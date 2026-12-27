# Geliştirme günlüğü

Rapor için tutulur. Yalnız yapılan ve çalıştırılan işler yazılır.

## 2026-12-27 — Sistemin kurulması

Başlangıç noktası, arayüz bileşenleri hazır bir web uygulaması prototipiydi. Arayüz tasarımı ve ortak bileşenler
(pencere, onay, bildirim, kabuk, giriş, dil seçimi, genel arama) korundu; kapsam dışı bölümler çıkarıldı,
veritabanı ve sunucu tarafı baştan yazıldı.

### Kararlar
- Sunucu: ders gereği C# / ASP.NET Core (.NET 10 LTS), minimal API.
- Veri erişimi: ORM yerine Npgsql ile doğrudan SQL. Neden: sorgular, trigger ve procedure'ler raporda ve arayüzde
  olduğu gibi gösterilebiliyor.
- Migration: numaralı SQL dosyaları ve `schema_migration` tablosu; uygulama açılışında çalışır.
- Durum alanı arayüzden yazılamaz; zimmet, kalibrasyon ve iş emri trigger'ları değiştirir.
- Servis notu zayıf varlık olarak `(service_order_id, line_no)` birincil anahtarıyla tasarlandı.
- Rol ve hesap etkinliği her istekte veritabanından okunur; yetki değişikliği açık oturumlarda hemen geçerli olur.
- Yazı tipleri ve ikonlar CDN yerine derlemeye eklendi; çalışma zamanında dış istek yoktur.
- Veriler kurgusaldır (`database/seed.sql`), yükleme isteğe bağlıdır.

### Karşılaşılan sorunlar ve çözümleri
- Başarısız kalibrasyonu olan cihaz, iade veya servis çıkışında "kullanılabilir" oluyordu → `fn_idle_status`
  eklendi; boşa çıkan cihazın durumu en güncel kalibrasyon sonucundan hesaplanıyor.
- JWT paketinin en güncel sürümü (11.x) .NET 10 ile uyumsuz → 10.0.16 sabitlendi.
- NuGet, geçişli `Microsoft.Bcl.Cryptography` 10.0.2 paketinde yüksek önemli açık bildirdi → 10.0.16'ya sabitlendi.
- Telefonda beş alt sekmenin etiketleri kesiliyordu → dört sekme ve "Diğer".

### Test sonuçları
- Backend: 13 entegrasyon testi geçti (PostgreSQL 14, geçici veritabanı).
- Frontend: typecheck, production build ve 6 birim testi geçti.
- Tarayıcı (Chromium, 1366px ve 390px): yanlış parola reddi, firma CRUD ve arama, bağlı kaydın silinememesi,
  zimmet → iade → kalibrasyon → iş emri → servis notu → kapatma, altı sorgu, genel arama, dil değiştirme,
  teknik personelin yönetici sayfasına erişememesi. Konsol hatası ve dış ağ isteği görülmedi (kasıtlı 401/409 dışında).

## 2026-12-27 — Teslim hazırlığı

### Kararlar
- Kurulum: Docker Compose; API derlenmiş arayüzü de sunar. Portlar yalnız 127.0.0.1'e açılır.
- Demo verisi yalnız boş veritabanına yüklenir ve geçmiş kayıtlar trigger ile procedure'lerden geçer.
- Parola değiştirme: `token_version` sütunu; parola değişince eski oturumlar geçersiz olur. Parolalar kırpılmaz.
- Veri sözlüğü, ER ve sınıf diyagramı veritabanı kataloğundan üretilir ve testle şemaya bağlanır; açıklamalar
  `COMMENT ON` ile şemada tutulur.
- Zimmet formu tüm cihazları durumlarıyla listeler; uygun olmayan seçimi veritabanı trigger'ı reddeder.
- `device_event_append_only` trigger'ı arayüzden denenebilsin diye her durumda geri alınan bir silme denemesi eklendi.

### Karşılaşılan sorunlar ve çözümleri
- `npm audit` 11 pakette açık bildirdi. Yama sürümleri yetmedi: React Router 6 → 7, Vitest 3 → 5, i18next 25 → 26,
  react-i18next 15 → 17. TypeScript hedef kitaplığı ES2022 yapıldı. Derleme ve testlerle doğrulandı; açık kalmadı.
- `CALL` bağımsız değişkeninde alt sorgu kullanılamaz ve `INOUT` parametresine değişken verilmelidir → demo verisinde
  `DO` bloklarında değişken kullanıldı.
- React Router 7 adres çubuğu güncellemesini bir sonraki çizimde uygular; tarayıcı testi onay kutusunu hemen
  denetlediği için düştü → test değişikliği bekleyecek şekilde düzeltildi.
- Mermaid CLI'nin tarayıcısı bu bilgisayarın sandbox kısıtı yüzünden açılmadı → diyagramlar Playwright tarayıcısında
  yerel `mermaid` paketiyle çizildi.
- Kapsayıcıda Npgsql, imajda olmayan Kerberos kitaplığı için hata satırı yazıyordu → Compose bağlantı dizesinde
  `GSS Encryption Mode=Disable`.

### Test sonuçları
- Depodan alınan temiz kopyada, imaj önbelleksiz derlenerek kurulum (demo verili ve verisiz) denendi.
- Backend: 32 test geçti. Frontend: typecheck, build ve 6 birim testi geçti.
- Tarayıcı: boş birimden kurulan Docker ortamında 24 test geçti.

### Eksikler
- HTTPS, sunucu kurulumu ve yedekleme yok.
- Firma, yetkili, kategori ve cihaz seçim listeleri en fazla 200 kayıt gösterir.
- Liste araması firma, yetkili, kategori, cihaz ve personelde vardır; hareket listelerinde yalnız süzme vardır.

### Depo taraması
- Tüm commit'ler, dosya nesneleri, commit iletileri ve dosya adları eski ad, kişi adı, sunucu adresi, hesap kodu ve
  özel anahtar kalıplarıyla, yerel parola ve JWT anahtarıyla da tarandı: eşleşme yok. Erişilemeyen Git nesnesi yok.
  PNG dosyalarında metin üstverisi yok.
- gitleaks üç bulgu verdi; üçü de bilerek yazılmış kurgusal değerdir: `ApiFixture.cs` (ilk commit'teki test
  parolası), `05-account.e2e.ts` (test parolası), `appsettings.Local.json.example` (yer tutucu anahtar).
- Commit yazarı olarak geliştiricinin adı ve e-posta adresi görünür.

## 2026-12-27 — Docker'ın kaldırılması

### Kararlar
- Dockerfile, Compose, `.env.example` ve Docker'a bağlı test betiği silindi. Yukarıdaki bölümlerde geçen Docker
  kurulumu artık yoktur.
- Kurulum ve başlatma tek Node betiğinde (`scripts/izmet.mjs`): Node zaten gerektiği için Windows ve Linux'a ayrı
  betik yazılmadı ve paket eklenmedi.
- Yalnız İzMet'e ait rol ve veritabanı oluşturulur; aynı adlı veritabanı başka role aitse kurulum durur.
- `npm start` derlenmiş arayüzü API üzerinden tek adresten sunar; `npm run dev` API ile Vite'ı birlikte açar.

### Karşılaşılan sorunlar ve çözümleri
- PowerShell `npm run ... -- --seçenek` içindeki seçeneği yutabildiği için seçenekler ayrı npm komutu yapıldı.

### Test sonuçları (PostgreSQL 18, Ubuntu 26.04)
- Temiz klon, boş NuGet ve npm önbelleği, sistemden ayrı boş bir PostgreSQL kümesi.
- Backend 32, birim 6, tarayıcı 24 test geçti.
- Demo verili ve demosuz kurulum, `create-user`, `start`, `dev`, Ctrl+C ile kapanış ve başkasına ait veritabanının
  reddi denendi.
- `sudo -u postgres` yolu sahte bir `sudo` ile denendi (gerçek `sudo` parola istediği için).
- Windows'ta hiçbir şey çalıştırılmadı.

## 2026-12-27 — GitHub'da yayınlama
- `er.png` içinde bazı tanımlayıcı olmayan ilişkiler düz çizgiyle çizilmişti (Mermaid'in uzun kenarlarda kesik deseni
  bozması) → çizim sırasında desen sabitlenerek yeniden üretildi. Düz çizgi yalnız `service_order`–`service_note`.
- Depo https://github.com/autkucakan/IzMet adresinde herkese açık yayınlandı; yalnız `main` dalı gönderildi.
