# İzMet

Üreticiden bağımsız ölçüm cihazı yönetimi: envanter, zimmet/teslim, kalibrasyon, bakım ve teknik servis takibi.
BMT-311 Veri Tabanı Yönetim Sistemleri dersi projesidir. Çalışmak için harici bir servise veya API'ye ihtiyaç duymaz;
yazı tipleri ve ikonlar uygulamayla birlikte gelir.

Teknolojiler: PostgreSQL 14, C# / ASP.NET Core (.NET 10) + Npgsql, React / TypeScript / Vite / Tailwind.

## Özellikler

- Cihaz, kategori, firma, firma yetkilisi ve personel kayıtları: ekleme, listeleme, arama, güncelleme, silme
- Yönetici ve teknik personel rolleri
- Zimmet/teslim ve iade, kalibrasyon kaydı, bakım/onarım iş emri ve servis notları
- Cihaz geçmişi (veritabanı trigger'ları yazar, değiştirilemez)
- **Veritabanı** ekranı: değerlendirme sorgularını çalıştırma, trigger ve stored procedure tanımlarını görme
- Türkçe ve İngilizce arayüz

## Kurulum

Gerekenler: .NET 10 SDK, Node.js 22+, PostgreSQL 14+ (aşağıda Docker ile).

```bash
docker run -d --name izmet-db --restart unless-stopped -e POSTGRES_USER=izmet -e POSTGRES_PASSWORD=<parola> \
  -e POSTGRES_DB=izmet -p 127.0.0.1:5433:5432 -v izmet-pgdata:/var/lib/postgresql/data postgres:14

cd backend/IzMet.Api
cp appsettings.Local.json.example appsettings.Local.json   # parolayı ve JWT anahtarını yazın; dosya git'e girmez
dotnet run -- create-user yonetici@izmet.example "Yönetici" admin     # parola sorulur, en az 10 karakter
dotnet run -- seed                                          # isteğe bağlı: kurgusal örnek veriler (boş veritabanına)
```

Tablolar, trigger'lar ve procedure'ler uygulama ilk açıldığında `database/migrations/` dosyalarından kurulur.

## Çalıştırma

```bash
cd backend/IzMet.Api && dotnet run                 # API: http://127.0.0.1:5080
cd frontend && npm ci && npm run dev               # arayüz: http://127.0.0.1:5173
```

## Test

```bash
IZMET_TEST_DB="Host=127.0.0.1;Port=5433;Database=izmet;Username=izmet;Password=<parola>" dotnet test backend/IzMet.Tests
npm --prefix frontend run build && npm --prefix frontend test
```

Backend testleri her çalışmada geçici bir veritabanı oluşturup siler; kullanıcının veritabanı oluşturma yetkisi olmalıdır.

## Dizinler

- `database/` şema, trigger, stored procedure ve örnek veri SQL dosyaları
- `backend/IzMet.Api/` API; `backend/IzMet.Tests/` entegrasyon testleri
- `frontend/` arayüz
- `docs/` gereksinimler, geliştirme günlüğü, tasarım kuralları

Sunucuya kurulum (HTTPS, servis tanımı, yedekleme) bu depoda yoktur; uygulama yerel çalıştırma için hazırlanmıştır.
