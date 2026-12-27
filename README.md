# İzMet

Üreticiden bağımsız ölçüm cihazı yönetimi: envanter, zimmet/teslim, kalibrasyon, bakım ve teknik servis takibi.
BMT-311 Veri Tabanı Yönetim Sistemleri dersi projesidir. Çalışırken harici bir servise ya da API'ye ihtiyaç duymaz.

PostgreSQL 14 · C# / ASP.NET Core (.NET 10) + Npgsql · React / TypeScript / Vite / Tailwind

![Genel bakış](docs/ekranlar/02-genel-bakis.png)

## Kurulum (yalnız Docker gerekir)

Gerekenler: Docker ve Docker Compose (Windows ve macOS'ta Docker Desktop). İlk derleme için internet bağlantısı gerekir.

```bash
docker compose up --build
```

Uygulama **http://localhost:8080** adresinde açılır. Boş veritabanına kurgusal demo verisi ve demo hesapları
kendiliğinden yüklenir.

| Hesap | Rol | Parola |
|---|---|---|
| `yonetici@izmet.example` | Yönetici | `Demo-Parola-2026` |
| `teknik@izmet.example` | Teknik personel | `Demo-Parola-2026` |
| `teknik2@izmet.example` | Teknik personel | `Demo-Parola-2026` |
| `ayrilan@izmet.example` | Pasif hesap (giriş yapamaz) | `Demo-Parola-2026` |

Demo parolası herkesçe bilinir. Portlar yalnız kurulumun yapıldığı bilgisayardan erişilebilir; uygulamayı ağa
açmadan önce demo verisini kapatın.

- Durdurma: `docker compose down`. Veriyi de silip baştan başlamak için `docker compose down -v`.
- Ayarlar (portlar, parola, JWT anahtarı): `.env.example` dosyasını `.env` adıyla kopyalayın.
- `IZMET_JWT_KEY` boşsa her açılışta yeni anahtar üretilir ve oturumlar kapanır.

### Demo verisi olmadan

```bash
IZMET_DEMO=false docker compose up --build -d      # PowerShell: $env:IZMET_DEMO="false"; docker compose up --build -d
docker compose run --rm app create-user yonetici@izmet.example "Ad Soyad" admin     # parola sorulur, en az 10 karakter
```

Demo verisi yalnız boş veritabanına yüklenir. Daha önce yüklendiyse önce `docker compose down -v` çalıştırın.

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

Gerekenler: .NET 10 SDK, Node.js 22.12+ ve Docker.

```bash
docker compose up -d db                                     # PostgreSQL: 127.0.0.1:5434
cp backend/IzMet.Api/appsettings.Local.json.example backend/IzMet.Api/appsettings.Local.json
cd backend/IzMet.Api && dotnet run -- seed && dotnet run    # API: http://127.0.0.1:5080
cd frontend && npm ci && npm run dev                        # arayüz: http://127.0.0.1:5173
```

`appsettings.Local.json` git'e girmez; JWT anahtarını kendiniz yazın.

## Test

```bash
# API ve veritabanı testleri (geçici veritabanı oluşturup siler)
IZMET_TEST_DB="Host=127.0.0.1;Port=5434;Database=izmet;Username=izmet;Password=izmet-yerel" dotnet test backend/IzMet.Tests
# Arayüz derlemesi ve birim testleri
cd frontend && npm ci && npm run build && npm test
# Tarayıcı testleri: sıfırdan Docker kurulumu açar, sonunda siler (bash, curl, Node.js ve Docker gerekir)
scripts/e2e.sh
```

Şema değişince veri sözlüğü, ER ve sınıf diyagramı `IZMET_UPDATE_DOCS=1` ile yeniden üretilir;
`docs/diyagramlar/*.png` dosyaları ayrıca yeniden çizilir.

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
testleri · `scripts/` test betiği · `docs/` belgeler

Uygulama yerel çalıştırma için hazırlanmıştır; HTTPS ve yedekleme bu depoda yoktur.
