using System.Threading.RateLimiting;
using System.Text.Json;
using IzMet.Api;
using IzMet.Api.Endpoints;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true).AddEnvironmentVariables();

var connectionString = builder.Configuration.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(connectionString))
    throw new InvalidOperationException("ConnectionStrings:Default tanımlı değil (appsettings.Local.json).");

builder.Services.AddNpgsqlDataSource(connectionString);
builder.Services.AddSingleton<Database>();
builder.Services.AddSingleton<Tokens>();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower);

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme).Configure<Tokens>((options, tokens) =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = Tokens.Issuer, ValidAudience = Tokens.Issuer, IssuerSigningKey = tokens.Key,
        RoleClaimType = "role", ClockSkew = TimeSpan.FromSeconds(30)
    };
    // Rol ve etkinlik her istekte veritabanından okunur; yetki değişikliği hemen geçerli olur.
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var db = context.HttpContext.RequestServices.GetRequiredService<Database>();
            var user = await db.One("SELECT role FROM app_user WHERE id = @id AND is_active", ("id", context.Principal!.Id()));
            if (user is null) context.Fail("inactive");
            else ((System.Security.Claims.ClaimsIdentity)context.Principal!.Identity!).AddClaim(new("role", (string)user["role"]!));
        }
    };
});
builder.Services.AddAuthorizationBuilder().AddPolicy(Roles.Admin, p => p.RequireAuthenticatedUser().RequireRole(Roles.Admin));

var loginLimit = builder.Configuration.GetValue("Login:AttemptsPerMinute", 10);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = loginLimit, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();
var source = app.Services.GetRequiredService<NpgsqlDataSource>();
await Migrator.Run(source);

// Komut satırı: migrate | seed | create-user <e-posta> "<ad soyad>" <admin|technician>
if (args is [var command, ..] && !command.StartsWith('-'))
    return await Cli.Run(command, args[1..], source, app.Services.GetRequiredService<Database>());

app.UseApiErrors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", async (Database db) => await db.One("SELECT 'ok' AS status"));
AuthEndpoints.MapAuth(app);

var api = app.MapGroup("/api").RequireAuthorization();
api.MapCrud();
api.MapOperations();
api.MapUsers();
api.MapDatabase();

app.Run();
return 0;

public partial class Program;
