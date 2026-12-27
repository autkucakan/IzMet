// İzMet'i kurar, başlatır ve test eder. Windows ve Linux'ta aynı komutlar; ek paket gerektirmez.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const apiDir = join(root, "backend", "IzMet.Api");
const webDir = join(root, "frontend");
const configPath = join(apiDir, "appsettings.Local.json");
const windows = process.platform === "win32";

class UserError extends Error {}

/** PATH'te, yoksa bilinen kurulum klasörlerinde arar. */
function find(name, folders = []) {
  const file = windows ? `${name}.exe` : name;
  for (const folder of [...(process.env.PATH ?? "").split(delimiter), ...folders])
    if (folder && existsSync(join(folder, file))) return join(folder, file);
  return null;
}

function dotnet() {
  const found = find("dotnet", [join(homedir(), ".dotnet"), "C:\\Program Files\\dotnet"]);
  if (!found) throw new UserError(".NET 10 SDK bulunamadı: https://dotnet.microsoft.com/download/dotnet/10.0");
  return found;
}

function psql() {
  const base = "C:\\Program Files\\PostgreSQL";
  const installed = windows && existsSync(base) ? readdirSync(base).sort((a, b) => b - a).map((v) => join(base, v, "bin")) : [];
  const found = find("psql", installed);
  if (!found) throw new UserError("psql bulunamadı. PostgreSQL 14 ya da üstünü kurun (bkz. README).");
  return found;
}

/** Komutu çalıştırır; başarısızsa durur. */
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", cwd: root, ...options });
  if (result.status !== 0) throw new UserError(`Komut başarısız oldu: ${command} ${args.join(" ")}`);
}

/** npm'i kabuk kullanmadan çalıştırır (Windows'ta npm bir .cmd dosyasıdır). */
function npm(args, cwd) {
  if (!process.env.npm_execpath) throw new UserError("Bu komutu npm ile çalıştırın, örneğin: npm start");
  run(process.execPath, [process.env.npm_execpath, ...args], { cwd });
}

function installWeb() {
  if (!existsSync(join(webDir, "node_modules", ".package-lock.json"))) npm(["ci"], webDir);
}

function buildApi() {
  run(dotnet(), ["build", apiDir, "-c", "Release", "-v", "quiet", "--nologo"]);
}

const apiArgs = (...args) => [join("bin", "Release", "net10.0", "IzMet.Api.dll"), ...args];

// --- Yapılandırma ve veritabanı ---------------------------------------------

function parseConnection(text) {
  return Object.fromEntries(text.split(";").filter(Boolean).map((part) => {
    const at = part.indexOf("=");
    return [part.slice(0, at).trim().toLowerCase(), part.slice(at + 1).trim()];
  }));
}

const connectionText = (c) => `Host=${c.host};Port=${c.port ?? "5432"};Database=${c.database};Username=${c.username};Password=${c.password}`;

function readConfig() {
  if (!existsSync(configPath)) return null;
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  return { config, connection: parseConnection(config.ConnectionStrings.Default) };
}

const libpqEnv = (c) => ({ ...process.env, PGHOST: c.host, PGPORT: c.port ?? "5432", PGUSER: c.username, PGPASSWORD: c.password, PGDATABASE: c.database });

/** İzMet hesabıyla tek sorgu çalıştırır; parola sormaz. */
function query(connection, sql) {
  const result = spawnSync(psql(), ["-X", "-w", "-Atc", sql], { env: libpqEnv(connection), encoding: "utf8" });
  return { ok: result.status === 0, value: result.stdout?.trim(), error: result.stderr?.trim() };
}

/**
 * Yönetici yetkisiyle SQL çalıştırır. PGUSER tanımlıysa libpq değişkenleri kullanılır; değilse Linux'ta
 * `sudo -u postgres`, Windows'ta parolası sorulan `postgres` hesabı.
 */
function asAdmin(sql, port) {
  const base = ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", process.env.PGDATABASE ?? "postgres"];
  let command = psql();
  let args = base;
  const options = { input: sql, stdio: ["pipe", "inherit", "inherit"], env: { ...process.env, PGCLIENTENCODING: "UTF8" } };
  if (!process.env.PGUSER) {
    if (windows) {
      console.log("PostgreSQL 'postgres' hesabının parolası sorulacak (kurulumda belirlediğiniz parola).");
      args = ["-h", "127.0.0.1", "-p", port, "-U", "postgres", ...base];
    } else {
      console.log("Rol ve veritabanı oluşturmak için sudo parolanız sorulabilir.");
      args = ["-u", "postgres", command, "-p", port, ...base];
      command = "sudo";
      options.cwd = "/";
    }
  }
  run(command, args, options);
}

/** Yalnız İzMet'e ait rolü ve veritabanını oluşturur; var olan başka hiçbir nesneye dokunmaz. */
function setup(flags) {
  const unknown = flags.filter((f) => !["--demosuz", "--test"].includes(f));
  if (unknown.length) throw new UserError(`Bilinmeyen seçenek: ${unknown.join(" ")}`);

  const existing = readConfig();
  const name = existing?.connection.database ?? process.env.IZMET_DB_NAME ?? "izmet";
  const role = existing?.connection.username ?? name;
  const host = existing?.connection.host ?? process.env.IZMET_DB_HOST ?? process.env.PGHOST ?? "127.0.0.1";
  const port = existing?.connection.port ?? process.env.IZMET_DB_PORT ?? process.env.PGPORT ?? "5432";
  const password = existing?.connection.password ?? process.env.IZMET_DB_PASSWORD ?? randomBytes(18).toString("base64url");
  for (const value of [name, role])
    if (!/^[a-z_][a-z0-9_]*$/.test(value)) throw new UserError(`Geçersiz veritabanı ya da rol adı: ${value}`);
  if (/['";\\\s]/.test(password)) throw new UserError("Veritabanı parolasında boşluk, tırnak, ters bölü ya da noktalı virgül olamaz.");
  const connection = { host, port, database: name, username: role, password };

  const testRights = flags.includes("--test") && query(connection, "SELECT rolcreatedb FROM pg_roles WHERE rolname = current_user").value !== "t";
  if (!query(connection, "SELECT 1").ok || testRights) {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/'/g, "");
    asAdmin(`
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_database WHERE datname = '${name}' AND pg_get_userbyid(datdba) <> '${role}') THEN
    RAISE EXCEPTION '"${name}" adlı veritabanı başka bir hesaba ait; dokunulmadı. IZMET_DB_NAME ile başka bir ad verin.';
  END IF;
END $$;
SELECT 'CREATE ROLE ${role} LOGIN PASSWORD ''${password}''' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') \\gexec
SELECT 'CREATE DATABASE ${name} OWNER ${role} TEMPLATE template0 ENCODING ''UTF8''' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = '${name}') \\gexec
ALTER DATABASE ${name} SET timezone = '${zone}';
${flags.includes("--test") ? `ALTER ROLE ${role} CREATEDB;` : ""}
`, port);
    const check = query(connection, "SELECT 1");
    if (!check.ok)
      throw new UserError(`'${role}' hesabıyla bağlanılamadı: ${check.error}\n` +
        "Bu rol önceden varsa parolasını IZMET_DB_PASSWORD ile verin ya da IZMET_DB_NAME ile başka bir ad seçin.");
  }

  const config = {
    ...existing?.config,
    ConnectionStrings: { Default: connectionText(connection) },
    Jwt: existing?.config.Jwt ?? { Key: randomBytes(48).toString("base64url") },
    Demo: { Seed: flags.includes("--demosuz") ? false : existing?.config.Demo?.Seed ?? true }
  };
  writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
  console.log(`Veritabanı hazır: ${name} (${host}:${port}). Ayarlar: ${configPath}`);
}

/** Ayar yoksa kurar; varsa veritabanına erişilebildiğini denetler. */
function ensureSetup() {
  const current = readConfig();
  if (!current) return setup([]);
  const check = query(current.connection, "SELECT 1");
  if (!check.ok) throw new UserError(`Veritabanına bağlanılamadı: ${check.error}\nPostgreSQL çalışıyor mu? Ayarlar: ${configPath}`);
}

// --- Çalıştırma ---------------------------------------------------------------

/** Süreçleri birlikte yürütür; biri kapanınca ya da Ctrl+C gelince hepsi kapanır. */
function together(processes) {
  const children = processes.map(([command, args, options]) => spawn(command, args, { stdio: "inherit", ...options }));
  let stopping = false;
  const stop = (code) => {
    if (stopping) return;
    stopping = true;
    for (const child of children) child.kill();
    process.exitCode = code;
  };
  for (const child of children) child.on("exit", (code) => stop(code ?? 0));
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
}

const appUrl = () => `http://127.0.0.1:${process.env.IZMET_PORT ?? "5080"}`;

/** Derlenmiş arayüzü ve API'yi tek adresten sunar. */
function start() {
  ensureSetup();
  installWeb();
  npm(["run", "build"], webDir);
  buildApi();
  console.log(`\nİzMet: ${appUrl()}  (durdurmak için Ctrl+C)\n`);
  together([[dotnet(), apiArgs(), { cwd: apiDir, env: { ...process.env, Urls: appUrl(), ASPNETCORE_WEBROOT: join(webDir, "dist") } }]]);
}

/** Geliştirme: API ve değişiklikleri anında yansıtan Vite birlikte. */
function dev() {
  ensureSetup();
  installWeb();
  buildApi();
  together([
    [dotnet(), apiArgs(), { cwd: apiDir, env: { ...process.env, Urls: appUrl() } }],
    [process.execPath, [join("node_modules", "vite", "bin", "vite.js")], { cwd: webDir, env: { ...process.env, IZMET_API_URL: appUrl() } }]
  ]);
}

function createUser(args) {
  ensureSetup();
  buildApi();
  run(dotnet(), apiArgs("create-user", ...args), { cwd: apiDir });
}

// --- Testler ------------------------------------------------------------------

/** Testler geçici veritabanı açar; CREATEDB yetkili bir bağlantı gerekir. */
function testConnection() {
  if (process.env.IZMET_TEST_DB) return process.env.IZMET_TEST_DB;
  const current = readConfig();
  if (current && query(current.connection, "SELECT rolcreatedb FROM pg_roles WHERE rolname = current_user").value === "t")
    return current.config.ConnectionStrings.Default;
  throw new UserError("Testler için önce: npm run setup -- --test");
}

function backendTests(extra = {}) {
  run(dotnet(), ["test", join(root, "backend", "IzMet.Tests"), "--nologo"], { env: { ...process.env, IZMET_TEST_DB: testConnection(), ...extra } });
}

function test() {
  backendTests();
  installWeb();
  npm(["run", "build"], webDir);
  npm(["test"], webDir);
}

/** Geçici bir veritabanı ve uygulama açar, tarayıcı testlerini çalıştırır, sonunda ikisini de kaldırır. */
async function testE2e(args) {
  const connection = parseConnection(testConnection());
  const database = `izmet_e2e_${randomBytes(6).toString("hex")}`;
  const admin = (sql) => run(psql(), ["-X", "-q", "-w", "-c", sql], { env: libpqEnv(connection) });
  const url = `http://127.0.0.1:${process.env.IZMET_E2E_PORT ?? "18080"}`;
  if (await fetch(`${url}/api/health`).then(() => true, () => false))
    throw new UserError(`${url} kullanımda; IZMET_E2E_PORT ile başka bir port verin.`);

  installWeb();
  npm(["run", "build"], webDir);
  buildApi();
  const playwright = join(webDir, "node_modules", "@playwright", "test", "cli.js");
  run(process.execPath, [playwright, "install", "chromium"], { cwd: webDir });

  // Ctrl+C alt süreci durdurur; temizlik yine de çalışsın diye betik açık kalır.
  process.on("SIGINT", () => {});
  admin(`CREATE DATABASE ${database}`);
  let api;
  try {
    api = spawn(dotnet(), apiArgs(), {
      cwd: apiDir, stdio: ["ignore", "ignore", "inherit"],
      env: {
        ...process.env, Urls: url, ASPNETCORE_WEBROOT: join(webDir, "dist"), Demo__Seed: "true", Login__AttemptsPerMinute: "1000",
        ConnectionStrings__Default: connectionText({ ...connection, database })
      }
    });
    let healthy = false;
    for (let i = 0; i < 60 && !healthy && api.exitCode === null; i++) {
      healthy = await fetch(`${url}/api/health`).then((r) => r.ok, () => false);
      if (!healthy) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (!healthy) throw new UserError("Test sunucusu başlamadı.");
    run(process.execPath, [playwright, "test", ...args], { cwd: webDir, env: { ...process.env, E2E_URL: url } });
  } finally {
    if (api && api.exitCode === null) {
      const closed = new Promise((resolve) => api.once("exit", resolve));
      api.kill();
      await closed;
    }
    admin(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
  }
}

const commands = {
  setup, start, dev, test, "create-user": createUser, "test-e2e": testE2e,
  // Veri sözlüğü, ER ve sınıf diyagramı şemadan yeniden üretilir.
  docs: () => backendTests({ IZMET_UPDATE_DOCS: "1" })
};

const [command, ...args] = process.argv.slice(2);
try {
  if (!commands[command]) throw new UserError(`Komutlar: ${Object.keys(commands).join(", ")}`);
  await commands[command](args);
} catch (error) {
  console.error(error instanceof UserError ? `\n${error.message}` : error);
  process.exitCode = 1;
}
