using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using static System.Net.HttpStatusCode;

namespace IzMet.Tests;

public sealed class ApiTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static string Unique() => Guid.NewGuid().ToString("N")[..10];

    private async Task<int> NewDevice()
    {
        var device = await api.Technician.Post("/api/devices", new { serial_no = "T-" + Unique(), name = "Test cihazı", category_id = 1 }).Json(Created);
        return device.GetProperty("id").GetInt32();
    }

    private async Task<string> Status(int device) =>
        (await api.Admin.GetFromJsonAsync<JsonElement>($"/api/devices/{device}")).GetProperty("status").GetString()!;

    private static string Today(int offset = 0) => DateOnly.FromDateTime(DateTime.Today).AddDays(offset).ToString("yyyy-MM-dd");

    [Fact]
    public async Task Login_rejects_wrong_password_and_requires_token()
    {
        var anonymous = api.Anonymous();
        Assert.Equal("invalid_credentials", await anonymous.Post("/api/auth/login",
            new { email = "yonetici@izmet.example", password = "yanlis-parola" }).Error(Unauthorized));
        Assert.Equal(Unauthorized, (await anonymous.GetAsync("/api/devices")).StatusCode);
    }

    [Theory]
    [InlineData("companies")]
    [InlineData("categories")]
    [InlineData("devices")]
    [InlineData("people")]
    public async Task Crud_create_search_update_delete(string resource)
    {
        var key = Unique();
        object Body(string label) => resource switch
        {
            "companies" => new { name = label },
            "categories" => new { name = label, calibration_interval_months = 6 },
            "devices" => new { serial_no = label, name = label, category_id = 1 },
            _ => new { full_name = label, company_id = 1 }
        };

        var id = (await api.Admin.Post($"/api/{resource}", Body(key)).Json(Created)).GetProperty("id").GetInt32();
        var found = await api.Admin.GetFromJsonAsync<JsonElement>($"/api/{resource}?q={key}");
        Assert.Equal(1, found.GetProperty("total").GetInt32());

        await api.Admin.PutAsJsonAsync($"/api/{resource}/{id}", Body(key + "-2")).Json(OK);
        var updated = await api.Admin.GetFromJsonAsync<JsonElement>($"/api/{resource}/{id}");
        Assert.Contains(key + "-2", updated.ToString());

        Assert.Equal(Forbidden, (await api.Technician.DeleteAsync($"/api/{resource}/{id}")).StatusCode);
        Assert.Equal(NoContent, (await api.Admin.DeleteAsync($"/api/{resource}/{id}")).StatusCode);
        Assert.Equal(NotFound, (await api.Admin.GetAsync($"/api/{resource}/{id}")).StatusCode);
    }

    [Fact]
    public async Task Constraints_are_reported_as_codes()
    {
        Assert.Equal("required", await api.Admin.Post("/api/companies", new { name = " " }).Error(UnprocessableEntity));
        Assert.Equal("duplicate", await api.Admin.Post("/api/devices", new { serial_no = "OM-0001", name = "x", category_id = 1 }).Error(Conflict));
        Assert.Equal("invalid_reference", await api.Admin.Post("/api/people", new { full_name = "x", company_id = 99999 }).Error(Conflict));
        Assert.Equal("in_use", await api.Admin.DeleteAsync("/api/companies/1").Error(Conflict));
        Assert.Equal("in_use", await api.Admin.DeleteAsync("/api/categories/1").Error(Conflict));
    }

    [Fact]
    public async Task Technician_cannot_manage_users_or_categories()
    {
        Assert.Equal(Forbidden, (await api.Technician.GetAsync("/api/users")).StatusCode);
        Assert.Equal(Forbidden, (await api.Technician.Post("/api/categories", new { name = Unique(), calibration_interval_months = 1 })).StatusCode);
        Assert.Equal(OK, (await api.Technician.GetAsync("/api/categories")).StatusCode);
    }

    [Fact]
    public async Task Assignment_and_return_change_status_and_history()
    {
        var device = await NewDevice();
        var assignment = (await api.Technician.Post("/api/assignments", new { device_id = device, person_id = 1, due_date = Today(7) }).Json(Created))
            .GetProperty("id").GetInt32();
        Assert.Equal("assigned", await Status(device));
        Assert.Equal("device_not_available", await api.Technician.Post("/api/assignments", new { device_id = device, person_id = 2 }).Error(Conflict));
        Assert.Equal("device_is_assigned", await api.Technician.Post("/api/service-orders",
            new { device_id = device, kind = "repair", description = "x" }).Error(Conflict));
        Assert.Equal("device_is_assigned", await api.Admin.Post($"/api/devices/{device}/retire").Error(Conflict));

        await api.Technician.Post($"/api/assignments/{assignment}/return", new { note = "sağlam" }).Json(NoContent);
        Assert.Equal("available", await Status(device));
        Assert.Equal("assignment_not_open", await api.Technician.Post($"/api/assignments/{assignment}/return").Error(Conflict));

        var events = await api.Admin.GetFromJsonAsync<JsonElement>($"/api/devices/{device}/events");
        var types = events.EnumerateArray().Select(e => e.GetProperty("event_type").GetString()).ToList();
        Assert.Contains("created", types);
        Assert.Contains("assigned", types);
        Assert.Contains("returned", types);
        Assert.All(events.EnumerateArray(), e => Assert.Equal("teknik@izmet.example", e.GetProperty("actor_name").GetString()));
    }

    [Fact]
    public async Task Calibration_sets_due_date_and_failure_blocks_assignment()
    {
        var device = await NewDevice();
        await api.Technician.Post("/api/calibrations",
            new { device_id = device, performed_on = "2026-01-10", result = "pass", certificate_no = Unique() }).Json(Created);
        var saved = await api.Admin.GetFromJsonAsync<JsonElement>($"/api/devices/{device}");
        Assert.Equal("2027-01-10", saved.GetProperty("next_calibration_due").GetString());

        var failed = (await api.Technician.Post("/api/calibrations",
            new { device_id = device, performed_on = Today(), result = "fail", certificate_no = Unique() }).Json(Created)).GetProperty("id").GetInt32();
        Assert.Equal("out_of_service", await Status(device));
        Assert.Equal("device_not_available", await api.Technician.Post("/api/assignments", new { device_id = device, person_id = 1 }).Error(Conflict));

        await api.Admin.DeleteAsync($"/api/calibrations/{failed}").Json(NoContent);
        Assert.Equal("available", await Status(device));
        Assert.Equal("calibration_in_future", await api.Technician.Post("/api/calibrations",
            new { device_id = device, performed_on = Today(2), result = "pass", certificate_no = Unique() }).Error(Conflict));
    }

    [Fact]
    public async Task Service_order_lifecycle_with_notes()
    {
        var device = await NewDevice();
        var order = (await api.Technician.Post("/api/service-orders",
            new { device_id = device, kind = "maintenance", description = "Periyodik bakım" }).Json(Created)).GetProperty("id").GetInt32();
        Assert.Equal("maintenance", await Status(device));

        await api.Technician.Post($"/api/service-orders/{order}/notes", new { body = "birinci" }).Json(Created);
        await api.Technician.Post($"/api/service-orders/{order}/notes", new { body = "ikinci" }).Json(Created);
        var detail = await api.Technician.GetFromJsonAsync<JsonElement>($"/api/service-orders/{order}");
        Assert.Equal([1, 2], detail.GetProperty("notes").EnumerateArray().Select(n => n.GetProperty("line_no").GetInt32()));

        Assert.Equal("resolution_required", await api.Technician.Post($"/api/service-orders/{order}/close", new { status = "completed" }).Error(Conflict));
        await api.Technician.Post($"/api/service-orders/{order}/close", new { status = "completed", resolution = "tamam" }).Json(NoContent);
        Assert.Equal("available", await Status(device));
    }

    [Fact]
    public async Task Retire_and_reactivate()
    {
        var device = await NewDevice();
        await api.Admin.Post($"/api/devices/{device}/retire").Json(NoContent);
        Assert.Equal("retired", await Status(device));
        Assert.Equal("device_retired", await api.Technician.Post("/api/service-orders",
            new { device_id = device, kind = "repair", description = "x" }).Error(Conflict));
        await api.Admin.Post($"/api/devices/{device}/reactivate").Json(NoContent);
        Assert.Equal("available", await Status(device));
    }

    [Fact]
    public async Task User_management_and_immediate_revocation()
    {
        var email = Unique() + "@izmet.example";
        var id = (await api.Admin.Post("/api/users", new { email, full_name = "Yeni Personel", role = "technician", password = ApiFixture.Password }).Json(Created))
            .GetProperty("id").GetInt32();
        var client = await api.SignIn(email);
        Assert.Equal(OK, (await client.GetAsync("/api/devices")).StatusCode);

        await api.Admin.PutAsJsonAsync($"/api/users/{id}", new { email, full_name = "Yeni Personel", role = "technician", is_active = false }).Json(OK);
        Assert.Equal(Unauthorized, (await client.GetAsync("/api/devices")).StatusCode);
        await api.Admin.DeleteAsync($"/api/users/{id}").Json(NoContent);

        var me = (await api.Admin.GetFromJsonAsync<JsonElement>("/api/auth/me")).GetProperty("id").GetInt32();
        Assert.Equal("cannot_delete_self", await api.Admin.DeleteAsync($"/api/users/{me}").Error(Conflict));
    }

    [Fact]
    public async Task Database_page_runs_every_query_and_lists_objects()
    {
        var queries = await api.Technician.GetFromJsonAsync<JsonElement>("/api/database/queries");
        foreach (var query in queries.EnumerateArray())
            await api.Technician.GetAsync($"/api/database/queries/{query.GetProperty("id").GetString()}").Json(OK);

        var objects = await api.Technician.GetFromJsonAsync<JsonElement>("/api/database/objects");
        Assert.True(objects.GetProperty("triggers").GetArrayLength() >= 7);
        Assert.Equal(4, objects.GetProperty("procedures").GetArrayLength());
        await api.Technician.GetAsync("/api/dashboard").Json(OK);
        await api.Technician.GetAsync("/api/assignments?open=true&device_id=1").Json(OK);
        await api.Technician.GetAsync("/api/service-orders?status=open").Json(OK);
    }
}
