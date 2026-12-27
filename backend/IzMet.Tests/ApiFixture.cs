using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using IzMet.Api;
using Microsoft.AspNetCore.Mvc.Testing;
using Npgsql;

namespace IzMet.Tests;

/// <summary>
/// Her test koşusu için geçici bir veritabanı kurar ve sonunda siler.
/// IZMET_TEST_DB: veritabanı oluşturma yetkisi olan bir PostgreSQL bağlantı dizesi.
/// </summary>
public sealed class ApiFixture : IAsyncLifetime
{
    public const string Password = "Test-Parolasi-123";
    private readonly string _server = Environment.GetEnvironmentVariable("IZMET_TEST_DB")
        ?? throw new InvalidOperationException("IZMET_TEST_DB ortam değişkeni tanımlı değil.");
    private readonly string _database = "izmet_test_" + Guid.NewGuid().ToString("N");
    private WebApplicationFactory<Program> _factory = null!;

    public HttpClient Admin { get; private set; } = null!;
    public HttpClient Technician { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        await Execute($"CREATE DATABASE {_database}");
        var connection = new NpgsqlConnectionStringBuilder(_server) { Database = _database }.ConnectionString;
        Environment.SetEnvironmentVariable("ConnectionStrings__Default", connection);
        Environment.SetEnvironmentVariable("Jwt__Key", Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N"));
        Environment.SetEnvironmentVariable("Login__AttemptsPerMinute", "1000");
        _factory = new WebApplicationFactory<Program>();
        _ = _factory.Server; // migration'lar burada çalışır

        await using var source = NpgsqlDataSource.Create(connection);
        var db = new Database(source);
        await Migrator.Seed(source);
        foreach (var (email, role) in new[] { ("yonetici@izmet.example", "admin"), ("teknik@izmet.example", "technician") })
            await db.Query("INSERT INTO app_user (email, full_name, role, password_hash) VALUES (@e, @e, @r, @h) RETURNING id",
                ("e", email), ("r", role), ("h", Passwords.Hash(Password)));

        Admin = await SignIn("yonetici@izmet.example");
        Technician = await SignIn("teknik@izmet.example");
    }

    public HttpClient Anonymous() => _factory.CreateClient();

    public async Task<HttpClient> SignIn(string email)
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email, password = Password });
        response.EnsureSuccessStatusCode();
        var token = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("access_token").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public async Task DisposeAsync()
    {
        _factory.Dispose();
        NpgsqlConnection.ClearAllPools();
        await Execute($"DROP DATABASE IF EXISTS {_database} WITH (FORCE)");
    }

    private async Task Execute(string sql)
    {
        await using var connection = new NpgsqlConnection(_server);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}

public static class Http
{
    public static async Task<JsonElement> Json(this Task<HttpResponseMessage> request, HttpStatusCode expected)
    {
        var response = await request;
        var text = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == expected, $"{(int)response.StatusCode}: {text}");
        return text.Length == 0 ? default : JsonDocument.Parse(text).RootElement;
    }

    public static async Task<string?> Error(this Task<HttpResponseMessage> request, HttpStatusCode expected) =>
        (await request.Json(expected)).GetProperty("code").GetString();

    public static Task<HttpResponseMessage> Post(this HttpClient client, string url, object? body = null) =>
        client.PostAsJsonAsync(url, body ?? new { });
}
