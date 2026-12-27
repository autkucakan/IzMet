using Npgsql;

namespace IzMet.Api;

public sealed class Row : Dictionary<string, object?>;

/// <summary>SQL doğrudan yazılır; ORM kullanılmaz. Parametreler her zaman ayrı gönderilir.</summary>
public sealed class Database(NpgsqlDataSource source)
{
    public async Task<List<Row>> Query(string sql, params (string Name, object? Value)[] args)
    {
        await using var command = source.CreateCommand(sql);
        return await Read(command, args);
    }

    public async Task<Row?> One(string sql, params (string Name, object? Value)[] args) =>
        (await Query(sql, args)).FirstOrDefault();

    /// <summary>Trigger'ların işlemi yapan kullanıcıyı görebilmesi için tek transaction içinde çalıştırır.</summary>
    public async Task<List<Row>> AsActor(int actorId, string sql, params (string Name, object? Value)[] args)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using (var actor = new NpgsqlCommand("SELECT set_config('izmet.actor_id', @id, true)", connection, transaction))
        {
            actor.Parameters.AddWithValue("id", actorId.ToString());
            await actor.ExecuteNonQueryAsync();
        }
        List<Row> rows;
        await using (var command = new NpgsqlCommand(sql, connection, transaction))
            rows = await Read(command, args);
        await transaction.CommitAsync();
        return rows;
    }

    private static async Task<List<Row>> Read(NpgsqlCommand command, (string Name, object? Value)[] args)
    {
        foreach (var (name, value) in args)
        {
            // Null değerlerin tipi SQL bağlamından çıkarılır.
            command.Parameters.Add(value is null
                ? new NpgsqlParameter(name, NpgsqlTypes.NpgsqlDbType.Unknown) { Value = DBNull.Value }
                : new NpgsqlParameter(name, value));
        }
        await using var reader = await command.ExecuteReaderAsync();
        var rows = new List<Row>();
        while (await reader.ReadAsync())
        {
            var row = new Row();
            for (var i = 0; i < reader.FieldCount; i++)
                row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
            rows.Add(row);
        }
        return rows;
    }
}

public static class Migrator
{
    public static async Task Run(NpgsqlDataSource source)
    {
        await using var connection = await source.OpenConnectionAsync();
        await Execute(connection, "SELECT pg_advisory_lock(727001)");
        try
        {
            await Execute(connection, "CREATE TABLE IF NOT EXISTS schema_migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
            var folder = Path.Combine(AppContext.BaseDirectory, "database", "migrations");
            foreach (var file in Directory.GetFiles(folder, "*.sql").Order(StringComparer.Ordinal))
            {
                var name = Path.GetFileName(file);
                await using var check = new NpgsqlCommand("SELECT 1 FROM schema_migration WHERE name = @n", connection);
                check.Parameters.AddWithValue("n", name);
                if (await check.ExecuteScalarAsync() is not null) continue;

                await using var transaction = await connection.BeginTransactionAsync();
                await Execute(connection, await File.ReadAllTextAsync(file));
                await using var mark = new NpgsqlCommand("INSERT INTO schema_migration (name) VALUES (@n)", connection);
                mark.Parameters.AddWithValue("n", name);
                await mark.ExecuteNonQueryAsync();
                await transaction.CommitAsync();
                Console.WriteLine($"migration: {name}");
            }
        }
        finally
        {
            await Execute(connection, "SELECT pg_advisory_unlock(727001)");
        }
    }

    public static async Task<bool> Seed(NpgsqlDataSource source)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var count = new NpgsqlCommand("SELECT (SELECT count(*) FROM device_category) + (SELECT count(*) FROM company)", connection);
        if ((long)(await count.ExecuteScalarAsync())! > 0) return false;
        await using var transaction = await connection.BeginTransactionAsync();
        await Execute(connection, await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "database", "seed.sql")));
        await transaction.CommitAsync();
        return true;
    }

    private static async Task Execute(NpgsqlConnection connection, string sql)
    {
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
