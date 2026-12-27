using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

namespace IzMet.Api;

public static class Roles
{
    public const string Admin = "admin";
    public const string Technician = "technician";
}

public static class Passwords
{
    private static readonly PasswordHasher<string> Hasher = new();

    public static string Hash(string password)
    {
        if (password.Length < 10) throw new ApiException(422, "password_too_short", "password");
        return Hasher.HashPassword("", password);
    }

    public static bool Verify(string hash, string password) =>
        Hasher.VerifyHashedPassword("", hash, password) != PasswordVerificationResult.Failed;
}

public sealed class Tokens(IConfiguration configuration)
{
    public const string Issuer = "izmet";

    public SymmetricSecurityKey Key { get; } = new(Encoding.UTF8.GetBytes(
        configuration["Jwt:Key"] is { Length: >= 32 } key ? key
            : throw new InvalidOperationException("Jwt:Key en az 32 karakter olmalı (appsettings.Local.json).")));

    public string Create(int userId) => new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
        Issuer, Issuer, [new Claim("sub", userId.ToString())],
        expires: DateTime.UtcNow.AddHours(configuration.GetValue("Jwt:Hours", 8)),
        signingCredentials: new SigningCredentials(Key, SecurityAlgorithms.HmacSha256)));
}

public static class UserClaims
{
    public static int Id(this ClaimsPrincipal user) => int.Parse(user.FindFirstValue("sub")!);
}
