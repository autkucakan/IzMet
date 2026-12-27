using System.Security.Claims;
using System.Text.Json;

namespace IzMet.Api.Endpoints;

public static class UserEndpoints
{
    public const string Columns = "id, email, full_name, role, is_active, created_at";

    public static void MapUsers(this RouteGroupBuilder api)
    {
        // Zimmet ve servis formlarındaki personel listesi; her rol okuyabilir.
        api.MapGet("/staff", (Database db) => db.Query("SELECT id, full_name, role FROM app_user WHERE is_active ORDER BY full_name"));

        var users = api.MapGroup("/users").RequireAuthorization(Roles.Admin);

        users.MapGet("", (Database db, string? q, int? page, int? page_size) =>
        {
            var sql = $"SELECT {Columns} FROM app_user";
            var args = new List<(string, object?)>();
            if (!string.IsNullOrWhiteSpace(q))
            {
                sql += " WHERE full_name ILIKE @q OR email ILIKE @q";
                args.Add(("q", $"%{q.Trim()}%"));
            }
            return Paging.Run(db, sql, "full_name", args, page, page_size);
        });

        users.MapPost("", async (Database db, JsonElement body) =>
        {
            var values = Input.Read(body, new("email", FieldType.Email, true), new("full_name", Required: true),
                new("role", Required: true), new("password", FieldType.Password, true));
            var password = (string)values.Single(v => v.Name == "password").Value!;
            var rows = await db.Query(
                "INSERT INTO app_user (email, full_name, role, password_hash) VALUES (@email, @full_name, @role, @hash) RETURNING id",
                [.. values.Where(v => v.Name != "password"), ("hash", Passwords.Hash(password))]);
            return Results.Created("/api/users", rows[0]);
        });

        users.MapPut("/{id:int}", async (Database db, ClaimsPrincipal current, int id, JsonElement body) =>
        {
            var values = Input.Read(body, new("email", FieldType.Email, true), new("full_name", Required: true),
                new("role", Required: true), new("is_active", Required: true), new("password", FieldType.Password));
            var role = (string)values.Single(v => v.Name == "role").Value!;
            var active = (string)values.Single(v => v.Name == "is_active").Value! == "true";
            var password = values.Single(v => v.Name == "password").Value as string;
            // Yönetici kendi yetkisini kaldırıp sistemi yöneticisiz bırakamaz.
            if (id == current.Id() && (role != Roles.Admin || !active)) throw new ApiException(409, "cannot_demote_self");

            var rows = await db.Query(
                "UPDATE app_user SET email = @email, full_name = @full_name, role = @role, is_active = @active, " +
                "password_hash = COALESCE(@hash::text, password_hash), " +
                "token_version = token_version + CASE WHEN @hash::text IS NULL THEN 0 ELSE 1 END WHERE id = @id RETURNING id",
                [.. values.Where(v => v.Name is "email" or "full_name" or "role"), ("active", active),
                 ("hash", password is null ? null : Passwords.Hash(password)), ("id", id)]);
            return rows.Count == 0 ? throw new ApiException(404, "not_found") : Results.Ok(rows[0]);
        });

        users.MapDelete("/{id:int}", async (Database db, ClaimsPrincipal current, int id) =>
        {
            if (id == current.Id()) throw new ApiException(409, "cannot_delete_self");
            var rows = await db.Query("DELETE FROM app_user WHERE id = @id RETURNING id", ("id", id));
            return rows.Count == 0 ? throw new ApiException(404, "not_found") : Results.NoContent();
        });
    }
}
