using System.Security.Claims;
using System.Text.Json;

namespace IzMet.Api.Endpoints;

public static class AuthEndpoints
{
    public static void MapAuth(this WebApplication app)
    {
        app.MapPost("/api/auth/login", async (Database db, Tokens tokens, JsonElement body) =>
        {
            var values = Input.Read(body, new("email", Required: true), new("password", FieldType.Password, true));
            var user = await db.One("SELECT id, token_version, password_hash FROM app_user WHERE lower(email) = lower(@email) AND is_active",
                values[0]);
            if (user is null || !Passwords.Verify((string)user["password_hash"]!, (string)values[1].Value!))
                throw new ApiException(401, "invalid_credentials");

            var id = (int)user["id"]!;
            var profile = await db.One($"SELECT {UserEndpoints.Columns} FROM app_user WHERE id = @id", ("id", id));
            return new { access_token = tokens.Create(id, (int)user["token_version"]!), user = profile };
        }).RequireRateLimiting("login");

        // Parolasını değiştiren kullanıcının diğer oturumları kapanır; bu oturum yeni belirteçle sürer.
        app.MapPost("/api/auth/password", async (Database db, Tokens tokens, ClaimsPrincipal principal, JsonElement body) =>
        {
            var values = Input.Read(body, new("current_password", FieldType.Password, true), new("new_password", FieldType.Password, true));
            var current = (string)values[0].Value!;
            var next = (string)values[1].Value!;
            var user = await db.One("SELECT password_hash FROM app_user WHERE id = @id", ("id", principal.Id()));
            if (!Passwords.Verify((string)user!["password_hash"]!, current))
                throw new ApiException(422, "wrong_password", "current_password");
            if (next == current) throw new ApiException(422, "password_unchanged", "new_password");

            var updated = await db.One("UPDATE app_user SET password_hash = @hash, token_version = token_version + 1 WHERE id = @id RETURNING token_version",
                ("hash", Passwords.Hash(next)), ("id", principal.Id()));
            return new { access_token = tokens.Create(principal.Id(), (int)updated!["token_version"]!) };
        }).RequireAuthorization().RequireRateLimiting("login");

        app.MapGet("/api/auth/me", (Database db, ClaimsPrincipal user) =>
            db.One($"SELECT {UserEndpoints.Columns} FROM app_user WHERE id = @id", ("id", user.Id()))).RequireAuthorization();
    }
}
