using System.Net.Http.Json;
using System.Text.Json;
using static System.Net.HttpStatusCode;

namespace IzMet.Tests;

public sealed class PasswordTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private const string Next = " yeni parola 456 ";

    private async Task<(string Email, int Id)> NewAccount()
    {
        var email = Guid.NewGuid().ToString("N")[..10] + "@izmet.example";
        var created = await api.Admin.Post("/api/users", new { email, full_name = "Parola Testi", role = "technician", password = ApiFixture.Password }).Json(Created);
        return (email, created.GetProperty("id").GetInt32());
    }

    [Fact]
    public async Task User_changes_own_password_and_other_sessions_end()
    {
        var (email, _) = await NewAccount();
        var current = await api.SignIn(email);
        var other = await api.SignIn(email);

        Assert.Equal("wrong_password", await current.Post("/api/auth/password",
            new { current_password = "yanlis-parola", new_password = Next }).Error(UnprocessableEntity));
        Assert.Equal("password_too_short", await current.Post("/api/auth/password",
            new { current_password = ApiFixture.Password, new_password = "kisa" }).Error(UnprocessableEntity));
        Assert.Equal("password_unchanged", await current.Post("/api/auth/password",
            new { current_password = ApiFixture.Password, new_password = ApiFixture.Password }).Error(UnprocessableEntity));
        Assert.Equal(OK, (await other.GetAsync("/api/auth/me")).StatusCode);

        var token = (await current.Post("/api/auth/password",
            new { current_password = ApiFixture.Password, new_password = Next }).Json(OK)).GetProperty("access_token").GetString();

        Assert.Equal(Unauthorized, (await current.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(Unauthorized, (await other.GetAsync("/api/auth/me")).StatusCode);
        current.DefaultRequestHeaders.Authorization = new("Bearer", token);
        Assert.Equal(OK, (await current.GetAsync("/api/auth/me")).StatusCode);

        // Baş ve sondaki boşluklar parolanın parçasıdır.
        await api.Anonymous().Post("/api/auth/login", new { email, password = Next.Trim() }).Json(Unauthorized);
        await api.Anonymous().Post("/api/auth/login", new { email, password = Next }).Json(OK);
        await api.Anonymous().Post("/api/auth/login", new { email, password = ApiFixture.Password }).Json(Unauthorized);
    }

    [Fact]
    public async Task Password_reset_by_administrator_ends_sessions()
    {
        var (email, id) = await NewAccount();
        var client = await api.SignIn(email);
        var body = new { email, full_name = "Parola Testi", role = "technician", is_active = true };

        await api.Admin.PutAsJsonAsync($"/api/users/{id}", body).Json(OK);
        Assert.Equal(OK, (await client.GetAsync("/api/auth/me")).StatusCode);

        await api.Admin.PutAsJsonAsync($"/api/users/{id}", new { body.email, body.full_name, body.role, body.is_active, password = Next }).Json(OK);
        Assert.Equal(Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
        await api.SignIn(email, Next);
    }
}
