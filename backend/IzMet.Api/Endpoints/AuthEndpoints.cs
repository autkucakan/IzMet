using System.Security.Claims;
using System.Text.Json;

namespace IzMet.Api.Endpoints;

public static class AuthEndpoints
{
    public static void MapAuth(this WebApplication app)
    {
        app.MapPost("/api/auth/login", async (Database db, Tokens tokens, JsonElement body) =>
        {
            var values = Input.Read(body, new("email", Required: true), new("password", Required: true));
            var user = await db.One("SELECT id, password_hash FROM app_user WHERE lower(email) = lower(@email) AND is_active",
                values[0]);
            if (user is null || !Passwords.Verify((string)user["password_hash"]!, (string)values[1].Value!))
                throw new ApiException(401, "invalid_credentials");

            var id = (int)user["id"]!;
            var profile = await db.One($"SELECT {UserEndpoints.Columns} FROM app_user WHERE id = @id", ("id", id));
            return new { access_token = tokens.Create(id), user = profile };
        }).RequireRateLimiting("login");

        app.MapGet("/api/auth/me", (Database db, ClaimsPrincipal user) =>
            db.One($"SELECT {UserEndpoints.Columns} FROM app_user WHERE id = @id", ("id", user.Id()))).RequireAuthorization();
    }
}
