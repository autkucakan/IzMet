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

### Eksikler
- Sunucu kurulumu (HTTPS, servis tanımı, yedekleme) yok.
- Parola sıfırlama yalnız yönetici eliyle; kullanıcı kendi parolasını değiştiremiyor.
- Firma, yetkili ve kategori seçim listeleri en fazla 200 kayıt gösterir.
