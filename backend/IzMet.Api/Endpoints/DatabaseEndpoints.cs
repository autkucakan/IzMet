using Npgsql;

namespace IzMet.Api.Endpoints;

/// <summary>Sorguları ve veritabanı nesnelerini arayüzden gösterir. Yalnız burada tanımlı sorgular çalıştırılır.</summary>
public static class DatabaseEndpoints
{
    public sealed record SavedQuery(string Id, string? Parameter, string Sql);

    public static readonly SavedQuery[] Queries =
    [
        new("calibration_due", "days", "SELECT * FROM fn_calibration_due(@days)"),
        new("devices_per_category", null, """
            SELECT c.name AS category, count(d.id) AS devices,
                   count(d.id) FILTER (WHERE d.status = 'available') AS available
            FROM device_category c
            LEFT JOIN device d ON d.category_id = c.id
            GROUP BY c.id, c.name
            ORDER BY devices DESC, c.name
            """),
        new("never_calibrated", null, """
            SELECT d.serial_no, d.name, d.status
            FROM device d
            WHERE NOT EXISTS (SELECT 1 FROM calibration k WHERE k.device_id = d.id)
            ORDER BY d.serial_no
            """),
        new("open_assignments", null, """
            SELECT d.serial_no, d.name AS device, COALESCE(u.full_name, p.full_name) AS holder,
                   c.name AS company, a.assigned_at, a.due_date
            FROM assignment a
            JOIN device d ON d.id = a.device_id
            LEFT JOIN app_user u ON u.id = a.user_id
            LEFT JOIN person p ON p.id = a.person_id
            LEFT JOIN company c ON c.id = p.company_id
            WHERE a.returned_at IS NULL
            ORDER BY a.due_date NULLS LAST
            """),
        new("technician_workload", null, """
            SELECT u.full_name AS technician,
                   (SELECT count(*) FROM service_order s WHERE s.technician_id = u.id AND s.closed_at IS NULL) AS open_orders,
                   (SELECT count(*) FROM calibration k WHERE k.technician_id = u.id) AS calibrations
            FROM app_user u
            WHERE u.is_active
            ORDER BY open_orders DESC, calibrations DESC, technician
            """),
        new("repeat_service", "minimum", """
            SELECT d.serial_no, d.name, count(*) AS orders, max(s.opened_at) AS last_opened
            FROM service_order s
            JOIN device d ON d.id = s.device_id
            GROUP BY d.id, d.serial_no, d.name
            HAVING count(*) >= @minimum
            ORDER BY orders DESC
            """),
    ];

    public static void MapDatabase(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/database");

        group.MapGet("/queries", () => Queries);

        group.MapGet("/queries/{id}", async (Database db, string id, int? value) =>
        {
            var query = Queries.FirstOrDefault(q => q.Id == id) ?? throw new ApiException(404, "not_found");
            return query.Parameter is null
                ? await db.Query(query.Sql)
                : await db.Query(query.Sql, (query.Parameter, Math.Clamp(value ?? (query.Parameter == "days" ? 30 : 1), 0, 3650)));
        });

        group.MapGet("/objects", async (Database db) => new
        {
            triggers = await db.Query("""
                SELECT t.tgname AS name, c.relname AS table_name,
                       pg_get_triggerdef(t.oid, true) AS definition, pg_get_functiondef(t.tgfoid) AS body
                FROM pg_trigger t
                JOIN pg_class c ON c.oid = t.tgrelid
                JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE NOT t.tgisinternal AND n.nspname = current_schema()
                ORDER BY c.relname, t.tgname
                """),
            procedures = await db.Query("""
                SELECT p.proname AS name, pg_get_functiondef(p.oid) AS body
                FROM pg_proc p
                JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = current_schema() AND p.prokind = 'p'
                ORDER BY p.proname
                """)
        });

        // Geçmişi silmeyi dener; engelleyen trigger'ın hatası arayüzde görülür. Engellenmese de geri alınır.
        group.MapPost("/history-guard", async (NpgsqlDataSource source) =>
        {
            await using var connection = await source.OpenConnectionAsync();
            await using var transaction = await connection.BeginTransactionAsync();
            await using var command = new NpgsqlCommand("DELETE FROM device_event WHERE id = (SELECT max(id) FROM device_event)", connection, transaction);
            var deleted = await command.ExecuteNonQueryAsync();
            await transaction.RollbackAsync();
            return deleted == 0 ? throw new ApiException(404, "not_found") : Results.Ok();
        });

        api.MapGet("/dashboard", (Database db) => db.One("""
            SELECT count(*) AS devices,
                   count(*) FILTER (WHERE status = 'available') AS available,
                   count(*) FILTER (WHERE status = 'assigned') AS assigned,
                   count(*) FILTER (WHERE status = 'maintenance') AS maintenance,
                   count(*) FILTER (WHERE status = 'out_of_service') AS out_of_service,
                   (SELECT count(*) FROM fn_calibration_due(30)) AS calibration_due
            FROM device
            """));
    }
}
