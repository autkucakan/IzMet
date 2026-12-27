using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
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

    // Anahtar verilmemişse her açılışta rastgele üretilir; yeniden başlatınca oturumlar kapanır.
    public SymmetricSecurityKey Key { get; } = new(configuration["Jwt:Key"] switch
    {
        null or "" => RandomNumberGenerator.GetBytes(64),
        { Length: >= 32 } key => Encoding.UTF8.GetBytes(key),
        _ => throw new InvalidOperationException("Jwt:Key en az 32 karakter olmalı.")
    });

    public string Create(int userId, int version) => new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
        Issuer, Issuer, [new Claim("sub", userId.ToString()), new Claim("ver", version.ToString())],
        expires: DateTime.UtcNow.AddHours(configuration.GetValue("Jwt:Hours", 8)),
        signingCredentials: new SigningCredentials(Key, SecurityAlgorithms.HmacSha256)));
}

public static class UserClaims
{
    public static int Id(this ClaimsPrincipal user) => int.Parse(user.FindFirstValue("sub")!);
}
