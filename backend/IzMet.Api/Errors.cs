using Npgsql;

namespace IzMet.Api;

/// <summary>İstemciye yalnız hata kodu döner; metni arayüz seçilen dile göre gösterir.</summary>
public sealed class ApiException(int status, string code, string? field = null) : Exception(code)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
    public string? Field { get; } = field;
}

public static class ErrorHandling
{
    public static void UseApiErrors(this WebApplication app) => app.Use(async (context, next) =>
    {
        try
        {
            await next();
        }
        catch (ApiException e)
        {
            await Write(context, e.Status, e.Code, e.Field);
        }
        catch (BadHttpRequestException)
        {
            await Write(context, 400, "invalid_request");
        }
        catch (PostgresException e)
        {
            var (status, code) = e.SqlState switch
            {
                // Trigger ve procedure'lerdeki RAISE EXCEPTION mesajı hata kodudur.
                PostgresErrorCodes.RaiseException => (409, e.MessageText),
                PostgresErrorCodes.UniqueViolation => (409, "duplicate"),
                PostgresErrorCodes.ForeignKeyViolation => (409, context.Request.Method == "DELETE" ? "in_use" : "invalid_reference"),
                PostgresErrorCodes.RestrictViolation => (409, "in_use"),
                PostgresErrorCodes.CheckViolation or PostgresErrorCodes.NotNullViolation => (422, "invalid_value"),
                _ => (500, "server_error")
            };
            if (status == 500) app.Logger.LogError(e, "Veritabanı hatası");
            await Write(context, status, code, constraint: e.ConstraintName);
        }
    });

    private static Task Write(HttpContext context, int status, string code, string? field = null, string? constraint = null)
    {
        context.Response.StatusCode = status;
        return context.Response.WriteAsJsonAsync(new { code, field, constraint });
    }
}
