# Doğrulama tablosu

Test adları: **B** = `backend/IzMet.Tests` (xUnit, gerçek PostgreSQL), **T** = `frontend/e2e` (Playwright, geçici
veritabanı), **F** = `frontend/src` birim testleri. Ekranlar `docs/ekranlar/` altındadır.

Son çalıştırma: 2026-12-27, Ubuntu 26.04, PostgreSQL 18. B: 32/32, T: 24/24, F: 6/6 geçti.

## Uygulama gereksinimleri

| Ölçüt | Kod | Ekran | Test | Sonuç |
|---|---|---|---|---|
| Ekleme, listeleme, güncelleme, silme (5 varlık) | `Endpoints/CrudEndpoints.cs`, `Endpoints/UserEndpoints.cs`, `pages/CrudPage.tsx`, `pages/resources.tsx` | [cihazlar](ekranlar/03-cihazlar.png), [personel](ekranlar/10-personel.png) | T `02-crud` "ekle, ara, güncelle, sil" (firma, yetkili, kategori, cihaz, personel); B `Crud_create_search_update_delete` | Geçti |
| Arama ve süzme | `CrudEndpoints.MapCrud` (ILIKE, parametreli), `components/Page.tsx`, `components/search/` | [cihazlar](ekranlar/03-cihazlar.png) | T `02-crud` "arama ve süzme"; F `searchUtils.test.ts` | Geçti |
| Giriş ve parola kontrolü | `Endpoints/AuthEndpoints.cs`, `Auth.cs` (`Passwords`), `pages/LoginPage.tsx` | [giriş](ekranlar/01-giris.png) | B `Login_rejects_wrong_password_and_requires_token`; T `05-account` "pasif hesap ve yanlış parola" | Geçti |
| Kullanıcının parolasını değiştirmesi | `AuthEndpoints` (`/api/auth/password`), `004_password.sql`, `components/ChangePasswordModal.tsx` | [parola](ekranlar/09-parola.png) | B `PasswordTests`; T `05-account` "parolasını değiştirir" | Geçti |
| Yönetici ve teknik personel yetkileri (API) | `Program.cs` (yetki politikası), uç noktalarda `RequireAuthorization` | — | B `RoleTests`: her uç nokta oturumsuz, teknik ve yönetici ile; listede olmayan uç nokta testi düşürür | Geçti |
| Yetkiler (arayüz) | `layouts/navigation.ts`, `App.tsx` (`AdminOnly`), sayfalardaki rol koşulları | [personel](ekranlar/10-personel.png) | T `04-roles`; B `User_management_and_immediate_revocation` | Geçti |
| Tutarlı arayüz, telefon, TR/EN | `layouts/AppShell.tsx`, `index.css`, `tailwind.config.js`, `i18n/` | [genel bakış](ekranlar/02-genel-bakis.png) | T `05-account` "telefon genişliği"; F `parity.test.ts` | Geçti |

## Veritabanı gereksinimleri

| Ölçüt | Kod | Ekran (tetiklendiği yer) | Test | Sonuç |
|---|---|---|---|---|
| `sp_assign_device` | `003_procedures.sql`, `OperationEndpoints.cs` | Cihaz / Zimmet → [zimmet](ekranlar/05-zimmet.png) | T `03-operations`; B `Assignment_and_return_change_status_and_history` | Geçti |
| `sp_return_device` | aynı | Zimmet → "İade al" | aynı | Geçti |
| `sp_record_calibration` | aynı | [kalibrasyon](ekranlar/06-kalibrasyon.png) | T `03-operations`; B `Calibration_sets_due_date_and_failure_blocks_assignment` | Geçti |
| `sp_close_service_order` | aynı | İş emri → "İş emrini kapat" ([servis](ekranlar/07-servis.png)) | T `03-operations` "iş emri"; B `Service_order_lifecycle_with_notes` | Geçti |
| Trigger `device_log` | `002_triggers.sql` | [cihaz geçmişi](ekranlar/04-cihaz.png) | T "device_log" | Geçti |
| Trigger `device_status_guard` | aynı | Zimmetli cihazı hizmet dışı bırakma | T "device_status_guard" | Geçti |
| Trigger `assignment_guard` | aynı | Zimmetli cihazı yeniden teslim etme | T "assignment_guard" | Geçti |
| Trigger `assignment_apply` | aynı | Zimmet sonrası durum ve geçmiş | T "sp_assign_device + assignment_apply" | Geçti |
| Trigger `calibration_apply` | aynı | Başarısız kalibrasyon ve kaydın silinmesi | T "calibration_apply" | Geçti |
| Trigger `service_order_guard` | aynı | Zimmetli cihaza iş emri açma | T "service_order_guard" | Geçti |
| Trigger `service_order_apply` | aynı | İş emri açma ve kapatma | T "iş emri" | Geçti |
| Trigger `device_event_append_only` | aynı; `DatabaseEndpoints` (`history-guard`) | Veritabanı → "Silmeyi dene" | T "device_event_append_only" | Geçti |
| Sorguların arayüzden çalışması | `DatabaseEndpoints.Queries`, `pages/DatabasePage.tsx` | [veritabanı](ekranlar/08-veritabani.png) | T "altı sorgu"; B `Database_page_runs_every_query_and_lists_objects` | Geçti |
| İlişkisel bütünlük ve kısıtlar | `001_tables.sql`, `Errors.cs` | Kullanılan kaydı silme, tekrar eden seri no | T "ilişkisel bütünlük"; B `Constraints_are_reported_as_codes` | Geçti |

## Tasarım belgeleri

| Ölçüt | Belge | Test | Sonuç |
|---|---|---|---|
| UNF, 1NF, 2NF, 3NF | [NORMALIZASYON.md](NORMALIZASYON.md) | B `NormalizationTests`: 3NF listesi şemayla aynı, 7 denetim sorgusu boş | Geçti |
| Veri sözlüğü | [VERI_SOZLUGU.md](VERI_SOZLUGU.md) | B `Data_dictionary_matches_schema` | Geçti |
| ER diyagramı | [er.png](diyagramlar/er.png) | B `Er_diagram_matches_schema` (`.mmd` kaynağı) | Geçti |
| UML sınıf diyagramı | [sinif.png](diyagramlar/sinif.png) | B `Class_diagram_matches_schema` (`.mmd` kaynağı) | Geçti |
| UML sıra, durum, kullanım | `diyagramlar/` | Elle yazıldı; otomatik testi yok | Gözle kontrol edildi |

## Veri, depo ve kurulum

| Ölçüt | Kanıt | Sonuç |
|---|---|---|
| Tüm varlık ve iş akışlarını kapsayan kurgusal demo verisi | `database/seed.sql`; B `DemoDataTests` (her durum, her tablo, her sorgu) | Geçti |
| Temiz kurulum ve tek komutla başlatma (Linux) | `package.json`, `scripts/izmet.mjs`; temiz klon, boş NuGet/npm önbelleği, boş PostgreSQL kümesi | Geçti |
| Windows kurulumu | README, `scripts/izmet.mjs` | **Denenmedi** |
| Bağımlılık açıkları | `npm audit`, `dotnet list package --vulnerable --include-transitive` | Bilinen açık yok |
| Git geçmişinde hassas bilgi | [GELISTIRME_GUNLUGU.md](GELISTIRME_GUNLUGU.md), "Depo taraması" | Bulgu yok |

## Henüz yapılmayanlar

- Nihai rapor yazılmadı; public GitHub adresi yok.
- Rapordaki varlık/ilişki anlatımı (güçlü/zayıf varlık, ilişki türleri) ayrı bir belge olarak hazırlanmadı; dayanağı
  ER diyagramı ve veri sözlüğüdür.
- Rapor için en fazla beş ekran görüntüsünün seçilip açıklanması.
