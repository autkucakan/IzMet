# İzMet

Üreticiden bağımsız ölçüm cihazı yönetimi: envanter, zimmet/teslim, kalibrasyon, bakım ve teknik servis takibi.
BMT-311 Veri Tabanı Yönetim Sistemleri dersi projesidir. Çalışırken harici bir servise ya da API'ye ihtiyaç duymaz.

PostgreSQL 14 · C# / ASP.NET Core (.NET 10) + Npgsql · React / TypeScript / Vite / Tailwind

![Genel bakış](docs/ekranlar/02-genel-bakis.png)

## Kurulum

### Gerekenler

| Yazılım | Sürüm | Windows | Linux (Ubuntu) |
|---|---|---|---|
| [PostgreSQL](https://www.postgresql.org/download/) | 14 ve üstü | Kurulum sihirbazı; `postgres` parolasını not edin | `sudo apt install postgresql` |
| [.NET SDK](https://dotnet.microsoft.com/download/dotnet/10.0) | 10 | SDK kurulum dosyası | `sudo apt install dotnet-sdk-10.0` |
| [Node.js](https://nodejs.org/) | 22.12 ve üstü | LTS kurulum dosyası | nodejs.org'daki LTS (dağıtım paketi eskiyse) |

İlk kurulumda NuGet ve npm paketleri için internet bağlantısı gerekir.

### Başlatma (Windows ve Linux)

```bash
git clone https://github.com/autkucakan/IzMet.git
cd IzMet
npm start
```

İlk çalıştırmada sırasıyla:

1. `izmet` adlı PostgreSQL rolünü ve veritabanını oluşturur. Linux'ta `sudo` parolanız, Windows'ta `postgres`
   hesabının parolası sorulur. Sonraki açılışlarda sorulmaz.
2. `backend/IzMet.Api/appsettings.Local.json` dosyasını rastgele veritabanı parolası ve JWT anahtarıyla yazar
   (git'e girmez).
3. Arayüzü ve API'yi derler.
4. Migration'ları, demo hesaplarını ve kurgusal verileri yükler.

Uygulama **http://127.0.0.1:5080** adresinde açılır. Durdurmak için Ctrl+C.

Windows'ta PowerShell `npm` betiğini engellerse `npm.cmd start` yazın ya da Komut İstemi kullanın.

| Hesap | Rol | Parola |
|---|---|---|
| `yonetici@izmet.example` | Yönetici | `Demo-Parola-2026` |
| `teknik@izmet.example` | Teknik personel | `Demo-Parola-2026` |
| `teknik2@izmet.example` | Teknik personel | `Demo-Parola-2026` |
| `ayrilan@izmet.example` | Pasif hesap (giriş yapamaz) | `Demo-Parola-2026` |

Demo parolası herkesçe bilinir. Uygulama yalnız kurulduğu bilgisayardan erişilebilir; ağa açmadan önce demo
verisini kapatın.

### Demo verisi olmadan

İlk `npm start` komutundan önce:

```bash
npm run setup:demosuz
npm run create-user -- yonetici@izmet.example "Ad Soyad" admin     # parola sorulur, en az 10 karakter
npm start
```

Demo verisi yalnız boş veritabanına yüklenir. Demo verisi yüklenmiş bir kurulumdan geçmek için veritabanını silip
(`DROP DATABASE izmet;`) yeniden kurun.

### Ayarlar

Ortam değişkenleri (Linux: `AD=değer npm start`; PowerShell: `$env:AD="değer"; npm start`):

| Değişken | Varsayılan | Ne zaman okunur |
|---|---|---|
| `IZMET_PORT` | 5080 | her başlatmada |
| `IZMET_DB_HOST`, `IZMET_DB_PORT` | 127.0.0.1, 5432 | ayar dosyası yazılırken |
| `IZMET_DB_NAME`, `IZMET_DB_PASSWORD` | `izmet`, rastgele | ayar dosyası yazılırken |
| `PGUSER`, `PGPASSWORD` | — | rol ve veritabanını `sudo`/`postgres` yerine bu yönetici hesabıyla oluşturur |

Kurulumdan sonra bağlantı `appsettings.Local.json` dosyasından değiştirilir. `izmet` adlı veritabanı başka bir role
aitse kurulum ona dokunmadan durur.

### Elle kurulum

Betiğin yaptığını kendiniz yapmak isterseniz: `psql` ile yönetici olarak
`CREATE ROLE izmet LOGIN PASSWORD '...'; CREATE DATABASE izmet OWNER izmet;` çalıştırın,
`appsettings.Local.json.example` dosyasını `appsettings.Local.json` adıyla kopyalayıp doldurun (demo verisi için
`"Seed": true`), sonra `npm start`.

## Kullanım

| Menü | Yapılanlar |
|---|---|
| Genel bakış | Durum sayıları; kalibrasyonu geciken ya da 30 gün içinde dolacak cihazlar |
| Cihazlar | Ekleme, arama, duruma göre süzme; cihaz sayfasında zimmet, kalibrasyon, iş emri ve değiştirilemez geçmiş |
| Zimmet | Personele ya da firma yetkilisine teslim, iade alma |
| Kalibrasyon | Kayıt ekleme; yönetici yanlış kaydı silebilir |
| Bakım / servis | İş emri açma, güncelleme, not ekleme, tamamlama ya da iptal |
| Kategoriler, Firmalar, Yetkililer | Kayıt yönetimi (kategori yalnız yönetici) |
| Veritabanı | Altı sorguyu çalıştırma, trigger ve stored procedure tanımları, geçmiş koruması denemesi |
| Personel | Hesap, rol ve etkinlik yönetimi (yalnız yönetici) |

Silme işlemleri yalnız yöneticiye açıktır. Herkes sol menüdeki (telefonda "Diğer") **Parola değiştir** ile kendi
parolasını değiştirir; diğer oturumları kapanır. Unutulan parolayı yönetici Personel ekranından yeniler.
Ctrl/⌘+K genel aramayı açar; arayüz Türkçe ve İngilizcedir.

### Sunum senaryosu (demo verisiyle)

1. Teknik personelle girin; menüde Personel'in ve listelerde silme düğmesinin olmadığını gösterin.
2. `OM-0004` cihazını bir yetkiliye zimmetleyin (`sp_assign_device`); geçmişte trigger kayıtlarını gösterin.
3. Zimmet ekranında aynı cihazı yeniden teslim etmeyi deneyin (`assignment_guard` reddeder).
4. İade alın, başarısız bir kalibrasyon kaydedin; cihaz "Kullanım dışı" olur.
5. İş emri açın, not ekleyin, tamamlayın (`sp_close_service_order`).
6. Veritabanı ekranında sorguları çalıştırın ve "Silmeyi dene" düğmesine basın.

Demo verisindeki geçmiş olayların zaman damgası verinin yüklendiği andır; zimmet, kalibrasyon ve iş emri
tarihleri yükleme gününe göre geçmişe dağıtılır.

## Geliştirme

```bash
npm run dev
```

API (http://127.0.0.1:5080) ve Vite (http://127.0.0.1:5173) birlikte açılır. Arayüz değişiklikleri anında
yansır; API kodu değişince komutu yeniden başlatın.

## Test

```bash
npm run setup:test    # bir kez: izmet rolüne geçici test veritabanı açma yetkisi (CREATEDB) verir
npm test              # API ve veritabanı testleri, arayüz derlemesi, birim testleri
npm run test:e2e      # tarayıcı testleri: geçici veritabanı ve sunucu açar, sonunda kaldırır
npm run docs:update   # şema değişince veri sözlüğü, ER ve sınıf diyagramı
```

`test:e2e` ilk çalıştırmada Playwright'ın Chromium tarayıcısını indirir (Linux'ta eksik kitaplık bildirirse
`cd frontend && npx playwright install-deps chromium`). `docs/diyagramlar/*.png` dosyaları ayrıca yeniden çizilir.

## Belgeler

- [Doğrulama tablosu](docs/DOGRULAMA.md): ölçüt, kod, ekran, test
- [Normalizasyon](docs/NORMALIZASYON.md): UNF → 3NF
- [Veri sözlüğü](docs/VERI_SOZLUGU.md)
- Diyagramlar: [ER](docs/diyagramlar/er.png), [sınıf](docs/diyagramlar/sinif.png),
  [kullanım](docs/diyagramlar/kullanim.png), [zimmet sırası](docs/diyagramlar/sirala-zimmet.png),
  [cihaz durumu](docs/diyagramlar/durum.png) (kaynakları aynı klasördeki `.mmd` dosyaları)
- [Gereksinimler](docs/PROJE_GEREKSINIMLERI.md), [geliştirme günlüğü](docs/GELISTIRME_GUNLUGU.md)

## Dizinler

`database/` şema, trigger, procedure ve demo verisi · `backend/` API ve testleri · `frontend/` arayüz ve tarayıcı
testleri · `scripts/` kurulum ve başlatma betiği · `docs/` belgeler

Uygulama yerel çalıştırma için hazırlanmıştır; HTTPS ve yedekleme bu depoda yoktur.
