using System.Text;
using IzMet.Api;
using Npgsql;

namespace IzMet.Tests;

/// <summary>
/// Veri sözlüğü, ER ve sınıf diyagramları çalışan şemanın kataloğundan üretilir. Depodaki dosya şemadan farklıysa
/// test başarısız olur; IZMET_UPDATE_DOCS=1 ile dosyalar yeniden yazılır.
/// </summary>
public sealed class SchemaDocsTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private sealed record Column(string Table, string Name, string Type, bool Required, string Keys, string Default, string Comment);
    private sealed record Reference(string Table, string Column, string Target, bool Required, bool Identifying, string OnDelete);

    private async Task<List<Row>> Query(string sql)
    {
        await using var source = NpgsqlDataSource.Create(api.ConnectionString);
        return await new Database(source).Query(sql);
    }

    private async Task<List<Column>> Columns() => (await Query("""
        SELECT c.relname AS "table", a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS required,
               concat_ws(', ',
                 CASE WHEN EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype = 'p' AND a.attnum = ANY (k.conkey)) THEN 'PK' END,
                 CASE WHEN EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype = 'f' AND a.attnum = ANY (k.conkey)) THEN 'FK' END,
                 CASE WHEN EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype = 'u' AND a.attnum = ANY (k.conkey)) THEN 'UQ' END) AS keys,
               CASE WHEN a.attidentity <> '' THEN 'identity' ELSE COALESCE(pg_get_expr(d.adbin, d.adrelid), '') END AS "default",
               COALESCE(col_description(c.oid, a.attnum), '') AS comment
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
        LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
        WHERE c.relkind = 'r' AND c.relname <> 'schema_migration'
        ORDER BY c.oid, a.attnum
        """)).Select(r => new Column((string)r["table"]!, (string)r["name"]!, ((string)r["type"]!).Replace("timestamp with time zone", "timestamptz"),
            (bool)r["required"]!, (string)r["keys"]!, (string)r["default"]!, (string)r["comment"]!)).ToList();

    private async Task<List<Reference>> References() => (await Query("""
        SELECT c.relname AS "table", a.attname AS "column", t.relname AS target, a.attnotnull AS required,
               EXISTS (SELECT 1 FROM pg_constraint p WHERE p.conrelid = c.oid AND p.contype = 'p' AND a.attnum = ANY (p.conkey)) AS identifying,
               CASE k.confdeltype WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' ELSE 'NO ACTION' END AS on_delete
        FROM pg_constraint k
        JOIN pg_class c ON c.oid = k.conrelid
        JOIN pg_class t ON t.oid = k.confrelid
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k.conkey[1]
        WHERE k.contype = 'f'
        ORDER BY c.oid, a.attnum
        """)).Select(r => new Reference((string)r["table"]!, (string)r["column"]!, (string)r["target"]!, (bool)r["required"]!,
            (bool)r["identifying"]!, (string)r["on_delete"]!)).ToList();

    internal static string Root()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(folder!.FullName, "package.json"))) folder = folder.Parent;
        return folder.FullName;
    }

    private static void Check(string relative, string expected)
    {
        var path = Path.Combine(Root(), relative);
        if (Environment.GetEnvironmentVariable("IZMET_UPDATE_DOCS") == "1") File.WriteAllText(path, expected);
        Assert.True(File.Exists(path) && File.ReadAllText(path) == expected,
            $"{relative} şemayla uyuşmuyor; IZMET_UPDATE_DOCS=1 ile testleri çalıştırın.");
    }

    [Fact]
    public async Task Data_dictionary_matches_schema()
    {
        var columns = await Columns();
        Assert.All(columns, c => Assert.False(c.Comment.Length == 0, $"{c.Table}.{c.Name} için COMMENT yok"));
        var tables = (await Query("""
            SELECT c.relname AS name, obj_description(c.oid) AS comment FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'schema_migration' ORDER BY c.oid
            """)).ToDictionary(r => (string)r["name"]!, r => (string)r["comment"]!);
        var constraints = await Query("""
            SELECT c.relname AS "table", k.conname AS name, pg_get_constraintdef(k.oid) AS definition
            FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid WHERE k.contype <> 'n' AND c.relname <> 'schema_migration'
            ORDER BY c.oid, k.contype, k.conname
            """);
        var indexes = await Query("""
            SELECT tablename AS "table", indexdef AS definition FROM pg_indexes i
            WHERE schemaname = 'public' AND tablename <> 'schema_migration'
              AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conname = i.indexname) ORDER BY tablename, indexname
            """);

        var text = new StringBuilder("# Veri sözlüğü\n\nÇalışan şemadan üretilir (`SchemaDocsTests`); elle düzenlenmez.\n");
        foreach (var (table, comment) in tables)
        {
            text.Append($"\n## {table}\n\n{comment}\n\n| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |\n|---|---|---|---|---|---|\n");
            foreach (var c in columns.Where(c => c.Table == table))
                text.Append($"| {c.Name} | {c.Type} | {(c.Required ? "hayır" : "evet")} | {c.Keys} | {c.Default.Replace("::text", "")} | {c.Comment} |\n");
            text.Append("\nKısıtlar:\n\n");
            foreach (var k in constraints.Where(k => (string)k["table"]! == table))
                text.Append($"- `{k["name"]}`: `{((string)k["definition"]!).Replace("::text", "")}`\n");
            foreach (var i in indexes.Where(i => (string)i["table"]! == table))
                text.Append($"- `{((string)i["definition"]!).Replace("public.", "").Replace("::text", "")}`\n");
        }
        Check("docs/VERI_SOZLUGU.md", text.ToString());
    }

    private static string Short(string type) => type == "timestamp with time zone" ? "timestamptz" : type;

    [Fact]
    public async Task Er_diagram_matches_schema()
    {
        var columns = await Columns();
        var text = new StringBuilder("erDiagram\n");
        foreach (var r in await References())
        {
            // Sol: başvurulan (1 ya da 0..1); sağ: başvuran (0..N). Düz çizgi tanımlayıcı ilişkidir.
            text.Append($"    {r.Target} {(r.Required ? "||" : "|o")}{(r.Identifying ? "--" : "..")}o{{ {r.Table} : \"{r.Column}\"\n");
        }
        foreach (var table in columns.GroupBy(c => c.Table))
        {
            text.Append($"    {table.Key} {{\n");
            foreach (var c in table)
                text.Append($"        {Short(c.Type)} {c.Name}{(c.Keys.Length > 0 ? " " + c.Keys.Replace("UQ", "UK") : "")}\n");
            text.Append("    }\n");
        }
        Check("docs/diyagramlar/er.mmd", text.ToString());
    }

    [Fact]
    public async Task Class_diagram_matches_schema()
    {
        var names = new Dictionary<string, string>
        {
            ["app_user"] = "Personel", ["company"] = "Firma", ["person"] = "Yetkili", ["device_category"] = "Kategori", ["device"] = "Cihaz",
            ["assignment"] = "Zimmet", ["calibration"] = "Kalibrasyon", ["service_order"] = "IsEmri", ["service_note"] = "ServisNotu",
            ["device_event"] = "CihazOlayi"
        };
        // İşlemler: sınıfın durumunu değiştiren stored procedure ve uç noktalar.
        var operations = new Dictionary<string, string[]>
        {
            ["app_user"] = ["girisYap()", "parolaDegistir()"],
            ["device"] = ["hizmetDisiBirak()", "yenidenKullan()"],
            ["assignment"] = ["sp_assign_device()", "sp_return_device()"],
            ["calibration"] = ["sp_record_calibration()"],
            ["service_order"] = ["ac()", "guncelle()", "sp_close_service_order()"],
        };
        var procedures = (await Query("SELECT proname AS name FROM pg_proc WHERE prokind = 'p' AND pronamespace = 'public'::regnamespace"))
            .Select(r => r["name"] + "()").ToList();
        Assert.Equal(procedures.Order(), operations.Values.SelectMany(o => o).Where(o => o.StartsWith("sp_")).Order());

        var columns = await Columns();
        var references = await References();
        var foreign = references.Select(r => (r.Table, r.Column)).ToHashSet();
        var text = new StringBuilder("classDiagram\n    direction LR\n");
        foreach (var table in columns.GroupBy(c => c.Table))
        {
            text.Append($"    class {names[table.Key]} {{\n");
            // UML'de yabancı anahtar öznitelik değil, ilişkidir.
            foreach (var c in table.Where(c => !foreign.Contains((c.Table, c.Name))))
                text.Append($"        -{Short(c.Type)} {c.Name}\n");
            foreach (var operation in operations.GetValueOrDefault(table.Key, []))
                text.Append($"        +{operation}\n");
            text.Append("    }\n");
        }
        foreach (var r in references)
        {
            var arrow = r.OnDelete == "CASCADE" ? "*--" : "--";
            text.Append($"    {names[r.Target]} \"{(r.Required ? "1" : "0..1")}\" {arrow} \"0..*\" {names[r.Table]} : {r.Column}\n");
        }
        Check("docs/diyagramlar/sinif.mmd", text.ToString());
    }
}
