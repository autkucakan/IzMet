using System.Security.Claims;
using System.Text.Json;

namespace IzMet.Api.Endpoints;

/// <summary>Zimmet, kalibrasyon ve servis işlemleri. Kurallar stored procedure ve trigger'lardadır.</summary>
public static class OperationEndpoints
{
    private const string Assignments = """
        SELECT a.*, d.serial_no, d.name AS device_name, COALESCE(u.full_name, p.full_name) AS holder_name,
               c.name AS company_name, k.full_name AS created_by_name
        FROM assignment a
        JOIN device d ON d.id = a.device_id
        JOIN app_user k ON k.id = a.created_by
        LEFT JOIN app_user u ON u.id = a.user_id
        LEFT JOIN person p ON p.id = a.person_id
        LEFT JOIN company c ON c.id = p.company_id
        """;

    private const string Calibrations = """
        SELECT k.*, d.serial_no, d.name AS device_name, u.full_name AS technician_name
        FROM calibration k
        JOIN device d ON d.id = k.device_id
        JOIN app_user u ON u.id = k.technician_id
        """;

    private const string Orders = """
        SELECT s.*, d.serial_no, d.name AS device_name, u.full_name AS technician_name
        FROM service_order s
        JOIN device d ON d.id = s.device_id
        LEFT JOIN app_user u ON u.id = s.technician_id
        """;

    public static void MapOperations(this RouteGroupBuilder api)
    {
        api.MapGet("/assignments", (Database db, int? device_id, bool? open, int? page, int? page_size) =>
        {
            var (sql, args) = Filter(Assignments, ("a.device_id = @device_id", "device_id", device_id));
            if (open == true) sql += (args.Count > 0 ? " AND " : " WHERE ") + "a.returned_at IS NULL";
            return Paging.Run(db, sql, "a.assigned_at DESC", args, page, page_size);
        });

        api.MapPost("/assignments", async (Database db, ClaimsPrincipal user, JsonElement body) =>
        {
            var values = Input.Read(body, new("device_id", FieldType.Int, true), new("user_id", FieldType.Int),
                new("person_id", FieldType.Int), new("due_date", FieldType.Date), new("purpose"));
            var rows = await db.AsActor(user.Id(),
                "CALL sp_assign_device(@device_id, @user_id::integer, @person_id::integer, @due_date::date, @purpose::text, @actor, NULL)",
                [.. values, ("actor", user.Id())]);
            return Results.Created("/api/assignments", new { id = rows[0]["p_assignment_id"] });
        });

        api.MapPost("/assignments/{id:int}/return", async (Database db, ClaimsPrincipal user, int id, JsonElement body) =>
        {
            var values = Input.Read(body, new Field("note"));
            await db.AsActor(user.Id(), "CALL sp_return_device(@id, @note::text, @actor)", [.. values, ("id", id), ("actor", user.Id())]);
            return Results.NoContent();
        });

        api.MapGet("/calibrations", (Database db, int? device_id, int? page, int? page_size) =>
        {
            var (sql, args) = Filter(Calibrations, ("k.device_id = @device_id", "device_id", device_id));
            return Paging.Run(db, sql, "k.performed_on DESC", args, page, page_size);
        });

        api.MapPost("/calibrations", async (Database db, ClaimsPrincipal user, JsonElement body) =>
        {
            var values = Input.Read(body, new("device_id", FieldType.Int, true), new("performed_on", FieldType.Date, true),
                new("result", Required: true), new("certificate_no", Required: true), new("note"));
            var rows = await db.AsActor(user.Id(),
                "CALL sp_record_calibration(@device_id, @performed_on, @result, @certificate_no, @note::text, @actor, NULL)",
                [.. values, ("actor", user.Id())]);
            return Results.Created("/api/calibrations", new { id = rows[0]["p_calibration_id"] });
        });

        // Yanlış girilen kayıt silinir; trigger sonraki kalibrasyon tarihini yeniden hesaplar.
        api.MapDelete("/calibrations/{id:int}", async (Database db, ClaimsPrincipal user, int id) =>
        {
            var rows = await db.AsActor(user.Id(), "DELETE FROM calibration WHERE id = @id RETURNING id", ("id", id));
            return rows.Count == 0 ? throw new ApiException(404, "not_found") : Results.NoContent();
        }).RequireAuthorization(Roles.Admin);

        api.MapGet("/service-orders", (Database db, int? device_id, string? status, int? page, int? page_size) =>
        {
            var (sql, args) = Filter(Orders, ("s.device_id = @device_id", "device_id", device_id),
                ("s.status = @status", "status", string.IsNullOrEmpty(status) ? null : status));
            return Paging.Run(db, sql, "s.opened_at DESC", args, page, page_size);
        });

        api.MapGet("/service-orders/{id:int}", async (Database db, int id) =>
        {
            var order = await db.One(Orders + " WHERE s.id = @id", ("id", id)) ?? throw new ApiException(404, "not_found");
            order["notes"] = await db.Query(
                "SELECT n.*, u.full_name AS author_name FROM service_note n JOIN app_user u ON u.id = n.author_id " +
                "WHERE n.service_order_id = @id ORDER BY n.line_no", ("id", id));
            return order;
        });

        api.MapPost("/service-orders", async (Database db, ClaimsPrincipal user, JsonElement body) =>
        {
            var values = Input.Read(body, new("device_id", FieldType.Int, true), new("kind", Required: true),
                new("description", Required: true), new("technician_id", FieldType.Int));
            var rows = await db.AsActor(user.Id(),
                "INSERT INTO service_order (device_id, kind, description, technician_id) " +
                "VALUES (@device_id, @kind, @description, @technician_id) RETURNING id", [.. values]);
            return Results.Created($"/api/service-orders/{rows[0]["id"]}", rows[0]);
        });

        api.MapPut("/service-orders/{id:int}", async (Database db, ClaimsPrincipal user, int id, JsonElement body) =>
        {
            var values = Input.Read(body, new("kind", Required: true), new("description", Required: true),
                new("technician_id", FieldType.Int), new("status", Required: true));
            var rows = await db.AsActor(user.Id(),
                "UPDATE service_order SET kind = @kind, description = @description, technician_id = @technician_id, status = @status " +
                "WHERE id = @id AND closed_at IS NULL RETURNING id", [.. values, ("id", id)]);
            return rows.Count == 0 ? throw new ApiException(409, "order_not_open") : Results.Ok(rows[0]);
        });

        api.MapPost("/service-orders/{id:int}/close", async (Database db, ClaimsPrincipal user, int id, JsonElement body) =>
        {
            var values = Input.Read(body, new("status", Required: true), new("resolution"));
            await db.AsActor(user.Id(), "CALL sp_close_service_order(@id, @status, @resolution::text, @actor)",
                [.. values, ("id", id), ("actor", user.Id())]);
            return Results.NoContent();
        });

        api.MapPost("/service-orders/{id:int}/notes", async (Database db, ClaimsPrincipal user, int id, JsonElement body) =>
        {
            var values = Input.Read(body, new Field("body", Required: true));
            // Satır numarası iş emrine göre artar; üst satır kilidi eşzamanlı eklemeleri sıraya koyar.
            var rows = await db.AsActor(user.Id(), """
                WITH parent AS (SELECT id FROM service_order WHERE id = @id FOR UPDATE)
                INSERT INTO service_note (service_order_id, line_no, author_id, body)
                SELECT p.id, COALESCE((SELECT max(line_no) FROM service_note WHERE service_order_id = p.id), 0) + 1, @actor, @body
                FROM parent p RETURNING line_no
                """, [.. values, ("id", id), ("actor", user.Id())]);
            return rows.Count == 0 ? throw new ApiException(404, "not_found") : Results.Created($"/api/service-orders/{id}", rows[0]);
        });

        api.MapDelete("/service-orders/{id:int}/notes/{line:int}", async (Database db, int id, int line) =>
        {
            var rows = await db.Query("DELETE FROM service_note WHERE service_order_id = @id AND line_no = @line RETURNING line_no",
                ("id", id), ("line", line));
            return rows.Count == 0 ? throw new ApiException(404, "not_found") : Results.NoContent();
        }).RequireAuthorization(Roles.Admin);

        api.MapGet("/devices/{id:int}/events", (Database db, int id) => db.Query(
            "SELECT e.*, u.full_name AS actor_name FROM device_event e LEFT JOIN app_user u ON u.id = e.actor_id " +
            "WHERE e.device_id = @id ORDER BY e.id DESC", ("id", id)));

        api.MapPost("/devices/{id:int}/retire", (Database db, ClaimsPrincipal user, int id) => SetStatus(db, user, id, "retired"))
            .RequireAuthorization(Roles.Admin);
        api.MapPost("/devices/{id:int}/reactivate", (Database db, ClaimsPrincipal user, int id) => SetStatus(db, user, id, "available"))
            .RequireAuthorization(Roles.Admin);
    }

    private static async Task<IResult> SetStatus(Database db, ClaimsPrincipal user, int id, string status)
    {
        var current = status == "available" ? "status = 'retired'" : "status <> 'retired'";
        var rows = await db.AsActor(user.Id(), $"UPDATE device SET status = {(status == "available" ? "fn_idle_status(id)" : "'retired'")} WHERE id = @id AND {current} RETURNING id",
            ("id", id));
        return rows.Count == 0 ? throw new ApiException(409, "status_unchanged") : Results.NoContent();
    }

    private static (string Sql, List<(string, object?)> Args) Filter(string sql, params (string Clause, string Name, object? Value)[] filters)
    {
        var active = filters.Where(f => f.Value is not null).ToList();
        if (active.Count > 0) sql += " WHERE " + string.Join(" AND ", active.Select(f => f.Clause));
        return (sql, active.Select(f => (f.Name, f.Value)).ToList());
    }
}
