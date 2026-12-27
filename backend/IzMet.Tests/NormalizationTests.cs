using System.Text.RegularExpressions;
using IzMet.Api;
using Npgsql;

namespace IzMet.Tests;

/// <summary>docs/NORMALIZASYON.md içindeki 3NF ilişkilerini ve doğrulama sorgularını çalışan veritabanında denetler.</summary>
public sealed class NormalizationTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static string Document => File.ReadAllText(Path.Combine(SchemaDocsTests.Root(), "docs", "NORMALIZASYON.md"));

    private static IEnumerable<string> Blocks(string language) =>
        Regex.Matches(Document, $"```{language}\n(.*?)```", RegexOptions.Singleline).Select(m => m.Groups[1].Value);

    private async Task<List<Row>> Query(string sql)
    {
        await using var source = NpgsqlDataSource.Create(api.ConnectionString);
        return await new Database(source).Query(sql);
    }

    [Fact]
    public async Task Third_normal_form_relations_are_the_schema()
    {
        var documented = Blocks("text").Single().Split('\n', StringSplitOptions.RemoveEmptyEntries).Order().ToList();
        var actual = (await Query("""
            SELECT table_name || '(' || string_agg(column_name, ', ' ORDER BY ordinal_position) || ')' AS relation
            FROM information_schema.columns WHERE table_schema = 'public' AND table_name <> 'schema_migration'
            GROUP BY table_name
            """)).Select(r => (string)r["relation"]!).Order().ToList();
        Assert.Equal(actual, documented);
    }

    [Fact]
    public async Task Documented_checks_find_no_violation()
    {
        var checks = Blocks("sql").ToList();
        Assert.Equal(7, checks.Count);
        foreach (var check in checks)
        {
            var rows = await Query(check);
            Assert.True(rows.Count == 0, $"{rows.Count} ihlal:\n{check}");
        }
    }
}
