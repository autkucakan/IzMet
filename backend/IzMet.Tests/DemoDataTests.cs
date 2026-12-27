using System.Net.Http.Json;
using System.Text.Json;
using IzMet.Api;
using Npgsql;

namespace IzMet.Tests;

/// <summary>Demo verisi her varlığı ve iş akışı durumunu kapsar ve kendi içinde tutarlıdır.</summary>
public sealed class DemoDataTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private async Task<List<Row>> Query(string sql)
    {
        await using var source = NpgsqlDataSource.Create(api.ConnectionString);
        return await new Database(source).Query(sql);
    }

    [Theory]
    [InlineData("SELECT DISTINCT status AS v FROM device", "available,assigned,maintenance,out_of_service,retired")]
    [InlineData("SELECT DISTINCT result AS v FROM calibration", "pass,adjusted,fail")]
    [InlineData("SELECT DISTINCT status AS v FROM service_order", "open,in_progress,completed,cancelled")]
    [InlineData("SELECT DISTINCT kind AS v FROM service_order", "maintenance,repair")]
    [InlineData("SELECT DISTINCT role AS v FROM app_user", "admin,technician")]
    [InlineData("SELECT DISTINCT (user_id IS NULL)::text || (returned_at IS NULL)::text AS v FROM assignment", "truetrue,truefalse,falsetrue,falsefalse")]
    [InlineData("SELECT DISTINCT event_type AS v FROM device_event", "created,status_changed,assigned,returned,calibrated,service_opened,service_closed")]
    public async Task Covers_every_state(string sql, string expected) =>
        Assert.Equal(expected.Split(',').Order(), (await Query(sql)).Select(r => (string)r["v"]!).Order());

    [Fact]
    public async Task Every_table_has_rows_and_every_query_returns_something()
    {
        foreach (var table in await Query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"))
            Assert.True((long)(await Query($"SELECT count(*) AS n FROM {table["table_name"]}"))[0]["n"]! > 0, $"{table["table_name"]} boş");

        foreach (var query in (await api.Admin.GetFromJsonAsync<JsonElement>("/api/database/queries")).EnumerateArray())
        {
            var id = query.GetProperty("id").GetString();
            var value = id == "repeat_service" ? "?value=2" : "";
            var rows = await api.Admin.GetFromJsonAsync<JsonElement>($"/api/database/queries/{id}{value}");
            Assert.True(rows.GetArrayLength() > 0, $"{id} sonuç döndürmüyor");
        }
    }

    [Fact]
    public async Task Stored_derived_values_match_their_sources()
    {
        // Denetimli tekrar: durum ve sonraki kalibrasyon tarihi trigger'larca kaynak kayıtlarla eşit tutulur.
        Assert.Empty(await Query("""
            SELECT d.serial_no FROM device d
            WHERE d.status <> 'retired' AND d.status <> CASE
                WHEN EXISTS (SELECT 1 FROM assignment a WHERE a.device_id = d.id AND a.returned_at IS NULL) THEN 'assigned'
                WHEN EXISTS (SELECT 1 FROM service_order s WHERE s.device_id = d.id AND s.closed_at IS NULL) THEN 'maintenance'
                ELSE fn_idle_status(d.id) END
            """));
        Assert.Empty(await Query("""
            SELECT d.serial_no FROM device d
            WHERE d.next_calibration_due IS DISTINCT FROM
                (SELECT k.next_due FROM calibration k WHERE k.device_id = d.id ORDER BY k.performed_on DESC, k.id DESC LIMIT 1)
            """));
    }

    [Fact]
    public async Task Inactive_demo_account_cannot_sign_in() =>
        await api.Anonymous().Post("/api/auth/login", new { email = "ayrilan@izmet.example", password = ApiFixture.Password })
            .Json(System.Net.HttpStatusCode.Unauthorized);
}
