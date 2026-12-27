using System.Net;
using System.Text;
using Microsoft.AspNetCore.Routing;

namespace IzMet.Tests;

/// <summary>Her uç noktanın kime açık olduğu. Yeni bir uç nokta buraya yazılmadan testler geçmez.</summary>
public sealed class RoleTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private const string Public = "herkes", SignedIn = "oturum", AdminOnly = "yönetici";

    private static readonly Dictionary<string, string> Matrix = Build();

    private static Dictionary<string, string> Build()
    {
        var matrix = new Dictionary<string, string>
        {
            ["GET /api/health"] = Public,
            ["POST /api/auth/login"] = Public,
            ["GET /api/auth/me"] = SignedIn,
            ["POST /api/auth/password"] = SignedIn,
            ["GET /api/staff"] = SignedIn,
            ["GET /api/dashboard"] = SignedIn,
            ["GET /api/assignments"] = SignedIn,
            ["POST /api/assignments"] = SignedIn,
            ["POST /api/assignments/{id:int}/return"] = SignedIn,
            ["GET /api/calibrations"] = SignedIn,
            ["POST /api/calibrations"] = SignedIn,
            ["DELETE /api/calibrations/{id:int}"] = AdminOnly,
            ["GET /api/service-orders"] = SignedIn,
            ["GET /api/service-orders/{id:int}"] = SignedIn,
            ["POST /api/service-orders"] = SignedIn,
            ["PUT /api/service-orders/{id:int}"] = SignedIn,
            ["POST /api/service-orders/{id:int}/close"] = SignedIn,
            ["POST /api/service-orders/{id:int}/notes"] = SignedIn,
            ["DELETE /api/service-orders/{id:int}/notes/{line:int}"] = AdminOnly,
            ["GET /api/devices/{id:int}/events"] = SignedIn,
            ["POST /api/devices/{id:int}/retire"] = AdminOnly,
            ["POST /api/devices/{id:int}/reactivate"] = AdminOnly,
            ["GET /api/users"] = AdminOnly,
            ["POST /api/users"] = AdminOnly,
            ["PUT /api/users/{id:int}"] = AdminOnly,
            ["DELETE /api/users/{id:int}"] = AdminOnly,
            ["GET /api/database/queries"] = SignedIn,
            ["GET /api/database/queries/{id}"] = SignedIn,
            ["GET /api/database/objects"] = SignedIn,
            ["POST /api/database/history-guard"] = SignedIn,
        };
        foreach (var name in new[] { "companies", "people", "categories", "devices" })
        {
            var write = name == "categories" ? AdminOnly : SignedIn;
            matrix[$"GET /api/{name}"] = SignedIn;
            matrix[$"GET /api/{name}/{{id:int}}"] = SignedIn;
            matrix[$"POST /api/{name}"] = write;
            matrix[$"PUT /api/{name}/{{id:int}}"] = write;
            matrix[$"DELETE /api/{name}/{{id:int}}"] = AdminOnly;
        }
        return matrix;
    }

    [Fact]
    public void Every_endpoint_is_listed_in_the_matrix()
    {
        var actual = api.Services<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .SelectMany(e => e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods
                .Select(method => $"{method} /{e.RoutePattern.RawText!.Trim('/')}") ?? [])
            .Where(route => route.Contains(" /api/") && !route.Contains("{**"))
            .Order().ToList();
        Assert.Equal(Matrix.Keys.Order().ToList(), actual);
    }

    [Fact]
    public async Task Anonymous_and_technician_are_refused_where_required()
    {
        var anonymous = api.Anonymous();
        var wrong = new List<string>();
        foreach (var (route, access) in Matrix.Where(r => r.Value != Public))
        {
            // Var olmayan kimlik ve boş gövde: yetki geçse bile hiçbir kayıt değişmez.
            var parts = route.Split(' ');
            var url = parts[1].Replace("{id:int}", "999999").Replace("{line:int}", "1").Replace("{id}", "calibration_due");
            var withoutToken = await Send(anonymous, parts[0], url);
            if (withoutToken != HttpStatusCode.Unauthorized) wrong.Add($"oturumsuz {route}: {withoutToken}");

            var technician = await Send(api.Technician, parts[0], url);
            if ((technician == HttpStatusCode.Forbidden) != (access == AdminOnly)) wrong.Add($"teknik {route}: {technician}");
            if (technician is HttpStatusCode.Unauthorized or HttpStatusCode.InternalServerError) wrong.Add($"teknik {route}: {technician}");

            if (access != AdminOnly) continue;
            var admin = await Send(api.Admin, parts[0], url);
            if (admin is HttpStatusCode.Forbidden or HttpStatusCode.Unauthorized or HttpStatusCode.InternalServerError)
                wrong.Add($"yönetici {route}: {admin}");
        }
        Assert.Empty(wrong);
    }

    private static async Task<HttpStatusCode> Send(HttpClient client, string method, string url)
    {
        using var request = new HttpRequestMessage(new HttpMethod(method), url);
        // history-guard gövde almaz; diğer yazma istekleri boş nesne gönderir.
        if (method is "POST" or "PUT") request.Content = new StringContent("{}", Encoding.UTF8, "application/json");
        return (await client.SendAsync(request)).StatusCode;
    }
}
