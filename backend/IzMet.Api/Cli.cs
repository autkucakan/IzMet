using Npgsql;

namespace IzMet.Api;

public static class Cli
{
    public static async Task<int> Run(string command, string[] args, NpgsqlDataSource source, Database db)
    {
        switch (command)
        {
            case "migrate":
                return 0;
            case "seed":
                Console.WriteLine(await Migrator.Seed(source) ? "Kurgusal örnek veriler yüklendi." : "Veritabanı boş değil; hiçbir şey eklenmedi.");
                return 0;
            case "create-user" when args is [var email, var name, var role]:
                try
                {
                    var password = ReadPassword();
                    await db.Query("INSERT INTO app_user (email, full_name, role, password_hash) VALUES (@e, @n, @r, @h) RETURNING id",
                        ("e", email), ("n", name), ("r", role), ("h", Passwords.Hash(password)));
                    Console.WriteLine("Hesap oluşturuldu: " + email);
                    return 0;
                }
                catch (ApiException e) { Console.Error.WriteLine("Parola en az 10 karakter olmalı (" + e.Code + ")."); return 1; }
                catch (PostgresException e) { Console.Error.WriteLine("Hesap oluşturulamadı: " + e.MessageText); return 1; }
            default:
                Console.Error.WriteLine("Komutlar: migrate | seed | create-user <e-posta> \"<ad soyad>\" <admin|technician>");
                return 2;
        }
    }

    private static string ReadPassword()
    {
        Console.Write("Parola: ");
        if (Console.IsInputRedirected) return Console.ReadLine() ?? "";
        var text = new System.Text.StringBuilder();
        while (Console.ReadKey(intercept: true) is var key && key.Key != ConsoleKey.Enter)
        {
            if (key.Key != ConsoleKey.Backspace) text.Append(key.KeyChar);
            else if (text.Length > 0) text.Length--;
        }
        Console.WriteLine();
        return text.ToString();
    }
}
