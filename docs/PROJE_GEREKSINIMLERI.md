# Proje gereksinimleri (BMT-311 Veri Tabanı Yönetim Sistemleri)

Gazi Üniversitesi, Teknoloji Fakültesi, Bilgisayar Mühendisliği.

## Uygulama
- Ekleme, silme, listeleme, güncelleme, arama. En az üç farklı varlık için CRUD.
- Kullanıcı paneli, giriş ve parola kontrolü.
- Yönetici ve teknik personel rolleri, role dayalı yetkilendirme.
- PostgreSQL trigger **ve** stored procedure.
- İlişkisel bütünlük ve gerekli kısıtlar.
- Sorunsuz çalışan, tutarlı arayüz.
- **Tüm CRUD işlemleri ve değerlendirmeye tabi veritabanı sorguları arayüzden erişilip çalıştırılabilmeli.**
- **Trigger ve stored procedure'ler arayüzdeki ilgili işlemlerle tetiklenmeli ve sonuçları arayüzde doğrulanabilmeli.**

## Veri ve depo
- Yalnız kurgusal veri.
- Public GitHub deposunda ve commit geçmişinde şirket bilgisi, gerçek veri veya erişim bilgisi olmaz.

## Karşılanma durumu
| Gereksinim | Karşılığı |
|---|---|
| CRUD ve arama | Firma, yetkili, kategori, cihaz, personel (`/api/...`, liste ekranları). |
| Giriş | E-posta + parola (PBKDF2), JWT, dakikada 10 deneme sınırı. |
| Roller | `admin`, `technician`. Silme, personel ve kategori yönetimi yalnız yönetici. |
| Stored procedure | `sp_assign_device`, `sp_return_device`, `sp_record_calibration`, `sp_close_service_order`. |
| Trigger | Durum koruma, cihaz günlüğü, zimmet, kalibrasyon, iş emri, geçmişin değiştirilemezliği. |
| Kısıtlar | PK, FK (RESTRICT/CASCADE/SET NULL), UNIQUE, kısmi UNIQUE indeks, CHECK. |
| Arayüzden doğrulama | Cihaz ekranındaki geçmiş tablosu; Veritabanı ekranındaki sorgular ve nesne tanımları. |

## Rapor (henüz yazılmadı)
1. Giriş: konu, amaç, çözülen ihtiyaçlar, hedef kitle, public GitHub adresi.
2. Proje içeriği: 2.1 tanıtım; 2.2 tasarım/geliştirme aşamaları, sorunlar ve çözümler, önemli kod bölümleri,
   en fazla beş açıklamalı ekran görüntüsü; 2.3 teknolojiler ve tercih nedenleri.
3. Veritabanı tasarımı: kavramsal (varlık, öznitelik, ilişki, ER, veri sözlüğü, Adım 1-4); mantıksal (güçlü/zayıf
   varlık, ilişki türleri, mantıksal model, UNF, 1NF, 2NF, 3NF); fiziksel (Adım 3-8, tablolar, veri tipleri, PK/FK,
   kısıtlar, başlangıç verileri).
4. Güncel veritabanı şeması ve okunaklı UML diyagramı.
5. Sonuç: başarı, avantaj, dezavantaj, eksikler, gelecek geliştirmeler, kazanımlar.
6. Kaynakça: gerçekten kullanılan kaynaklar, metin içi numaralı atıf, bağlantı.

İçindekiler bulunur. Rapor gerçek kod ve şemayla birebir uyumlu olur; yapılmamış iş, çalıştırılmamış test veya
kullanılmamış teknoloji yazılmaz.
