using System.Security.Claims;
using System.Text.Json;

namespace IzMet.Api.Endpoints;

/// <summary>Tek tablolu varlıkların listeleme, arama, ekleme, güncelleme ve silme işlemleri.</summary>
/// <param name="Select">Liste ve ayrıntı sorgusunun FROM kısmına kadar olan bölümü; ana tablonun takma adı t'dir.</param>
public sealed record Resource(string Path, string Table, string Select, string[] Search, Field[] Fields, string OrderBy, bool AdminWrites = false);

public static class CrudEndpoints
{
    public static readonly Resource[] Resources =
    [
        new("companies", "company",
            "SELECT t.*, (SELECT count(*) FROM person p WHERE p.company_id = t.id) AS person_count FROM company t",
            ["t.name", "t.city", "t.email"],
            [new("name", Required: true), new("city"), new("address"), new("phone"), new("email", FieldType.Email)],
            "t.name"),
        new("people", "person",
            "SELECT t.*, c.name AS company_name FROM person t JOIN company c ON c.id = t.company_id",
            ["t.full_name", "t.email", "c.name"],
            [new("company_id", FieldType.Int, true), new("full_name", Required: true), new("title"), new("phone"), new("email", FieldType.Email)],
            "t.full_name"),
        new("categories", "device_category",
            "SELECT t.*, (SELECT count(*) FROM device d WHERE d.category_id = t.id) AS device_count FROM device_category t",
            ["t.name"],
            [new("name", Required: true), new("calibration_interval_months", FieldType.Int, true)],
            "t.name", AdminWrites: true),
        // status alanı bilerek yazılamaz: durum zimmet, kalibrasyon ve servis trigger'larıyla değişir.
        new("devices", "device",
            "SELECT t.*, c.name AS category_name FROM device t JOIN device_category c ON c.id = t.category_id",
            ["t.serial_no", "t.name", "t.manufacturer", "t.model", "t.location", "c.name"],
            [new("serial_no", Required: true), new("name", Required: true), new("category_id", FieldType.Int, true), new("manufacturer"),
             new("model"), new("location"), new("purchase_date", FieldType.Date), new("warranty_end", FieldType.Date),
             new("calibration_interval_months", FieldType.Int), new("notes")],
            "t.serial_no"),
    ];

    public static void MapCrud(this RouteGroupBuilder api)
    {
        foreach (var resource in Resources)
        {
            var group = api.MapGroup("/" + resource.Path);

            group.MapGet("", async (Database db, string? q, string? status, int? page, int? page_size) =>
            {
                var where = new List<string>();
                var args = new List<(string, object?)>();
                if (!string.IsNullOrWhiteSpace(q))
                {
                    where.Add("(" + string.Join(" OR ", resource.Search.Select(column => $"{column} ILIKE @q")) + ")");
                    args.Add(("q", "%" + Like(q.Trim()) + "%"));
                }
                if (resource.Table == "device" && !string.IsNullOrEmpty(status))
                {
                    where.Add("t.status = @status");
                    args.Add(("status", status));
                }
                var filtered = resource.Select + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "");
                return await Paging.Run(db, filtered, resource.OrderBy, args, page, page_size);
            });

            group.MapGet("/{id:int}", async (Database db, int id) =>
                await db.One($"{resource.Select} WHERE t.id = @id", ("id", id)) ?? throw new ApiException(404, "not_found"));

            var create = group.MapPost("", async (Database db, ClaimsPrincipal user, JsonElement body) =>
            {
                var values = Input.Read(body, resource.Fields);
                // Gönderilmeyen isteğe bağlı alanlar tablonun varsayılan değerini alır.
                var given = values.Where(v => v.Value is not null).ToList();
                var sql = $"INSERT INTO {resource.Table} ({string.Join(", ", given.Select(v => v.Name))}) " +
                          $"VALUES ({string.Join(", ", given.Select(v => "@" + v.Name))}) RETURNING id";
                var rows = await db.AsActor(user.Id(), sql, [.. given]);
                return Results.Created($"/api/{resource.Path}/{rows[0]["id"]}", rows[0]);
            });

            var update = group.MapPut("/{id:int}", async (Database db, ClaimsPrincipal user, int id, JsonElement body) =>
            {
                var values = Input.Read(body, resource.Fields);
                var sql = $"UPDATE {resource.Table} SET {string.Join(", ", values.Select(v => $"{v.Name} = @{v.Name}"))} WHERE id = @id RETURNING id";
                var rows = await db.AsActor(user.Id(), sql, [.. values, ("id", id)]);
                return rows.Count == 0 ? throw new ApiException(404, "not_found") : Results.Ok(rows[0]);
            });

            group.MapDelete("/{id:int}", async (Database db, ClaimsPrincipal user, int id) =>
            {
                var rows = await db.AsActor(user.Id(), $"DELETE FROM {resource.Table} WHERE id = @id RETURNING id", ("id", id));
                return rows.Count == 0 ? throw new ApiException(404, "not_found") : Results.NoContent();
            }).RequireAuthorization(Roles.Admin);

            if (resource.AdminWrites)
            {
                create.RequireAuthorization(Roles.Admin);
                update.RequireAuthorization(Roles.Admin);
            }
        }
    }

    private static string Like(string value) => value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}

public static class Paging
{
    public static async Task<object> Run(Database db, string sql, string orderBy, List<(string, object?)> args, int? page, int? pageSize)
    {
        var size = Math.Clamp(pageSize ?? 25, 1, 200);
        var offset = (Math.Clamp(page ?? 1, 1, 100_000) - 1) * size;
        // ORDER BY ifadesi t takma adını kullandığı için sayfalama iç sorguya eklenir.
        var items = await db.Query($"{sql} ORDER BY {orderBy}, 1 LIMIT {size} OFFSET {offset}", [.. args]);
        var total = await db.One($"SELECT count(*) AS total FROM ({sql}) x", [.. args]);
        return new { items, total = total!["total"] };
    }
}
