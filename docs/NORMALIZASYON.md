# Normalizasyon: UNF → 1NF → 2NF → 3NF

Başlangıç noktası, bir cihazla ilgili her şeyin yazıldığı tek bir **cihaz takip formudur**. Son aşama
`database/migrations/` içindeki şemanın kendisidir: 3NF ilişki listesi ve sayfanın sonundaki sorgular
`NormalizationTests` tarafından bu dosyadan okunup çalışan veritabanında denetlenir.

Gösterim: <u>altı çizili</u> = birincil anahtar, `{ … }` = tekrarlayan grup, `→` = işlevsel bağımlılık.

## UNF (normalleştirilmemiş form)

CIHAZ_FORMU(<u>seri_no</u>, cihaz_adi, kategori_adi, kategori_kal_araligi, uretici, model, konum, alim_tarihi,
garanti_bitisi, cihaza_ozel_aralik, sonraki_kalibrasyon, durum, notlar,

- { zimmet_no, personel_eposta, personel_ad, yetkili_no, yetkili_ad, yetkili_gorev, yetkili_telefon, yetkili_eposta,
  firma_adi, firma_sehir, firma_adres, firma_telefon, firma_eposta, amac, teslim_ani, beklenen_iade, iade_ani,
  iade_notu, islemi_yapan_eposta },
- { sertifika_no, kalibrasyon_tarihi, sonuc, gecerlilik, teknisyen_eposta, teknisyen_ad, kalibrasyon_notu },
- { is_emri_no, tur, is_durumu, teknisyen_eposta, aciklama, yapilan_islem, acilis, kapanis,
  { satir_no, yazan_eposta, yazan_ad, not_metni, not_ani } },
- { olay_no, olay_turu, ayrinti, yapan_eposta, olay_ani })

Sorunlar: bir hücrede çok değer, iç içe tekrarlayan gruplar; firma ve personel bilgisi her harekette yinelenir;
hiç hareketi olmayan bir firma ya da personel kaydedilemez (ekleme anomalisi).

## 1NF: tekrarlayan gruplar ayrılır, her alan tek değer tutar

Her grup, ana anahtar ile kendi ayırt edicisini taşıyan ayrı bir ilişkiye dönüşür:

- ZIMMET_1(<u>seri_no, zimmet_no</u>, cihaz bilgileri, personel, yetkili ve firma bilgileri, amac, teslim_ani, …)
- KALIBRASYON_1(<u>seri_no, sertifika_no</u>, cihaz bilgileri, kalibrasyon_tarihi, sonuc, teknisyen_ad, …)
- IS_EMRI_NOTU_1(<u>seri_no, is_emri_no, satir_no</u>, cihaz bilgileri, iş emri bilgileri, yazan_ad, not_metni, …)
- OLAY_1(<u>seri_no, olay_no</u>, cihaz bilgileri, olay_turu, …)

Notu olmayan iş emri ve hareketi olmayan cihaz bu biçimde boş satır gerektirir; 2NF ile ortadan kalkar.

## 2NF: anahtarın yalnız bir parçasına bağlı alanlar ayrılır

| Kısmi bağımlılık | Ayrılan ilişki |
|---|---|
| seri_no → cihaz_adi, kategori_adi, kategori_kal_araligi, uretici, model, … | CIHAZ |
| is_emri_no → seri_no, tur, is_durumu, aciklama, acilis, … (nottan bağımsız) | IS_EMRI |
| (is_emri_no, satir_no) → yazan, not_metni, not_ani | SERVIS_NOTU |
| zimmet_no → seri_no ve teslim bilgileri; sertifika_no → seri_no ve kalibrasyon bilgileri; olay_no → seri_no ve olay bilgileri | ZIMMET, KALIBRASYON, OLAY |

`seri_no` artık bu ilişkilerde anahtarın parçası değil, yabancı anahtardır. `SERVIS_NOTU` anahtarı iki parçalıdır ve
iki parçaya birden bağlıdır; satır numarası iş emri olmadan anlam taşımaz (zayıf varlık).

## 3NF: anahtar olmayan alan üzerinden bağımlılıklar ayrılır

| Geçişli bağımlılık | Ayrılan ilişki |
|---|---|
| seri_no → kategori_adi → kategori_kal_araligi | device_category |
| zimmet_no → yetkili_no → yetkili_ad, gorev, telefon, eposta, firma | person |
| yetkili_no → firma_adi → firma_sehir, adres, telefon, eposta | company |
| sertifika_no → teknisyen_eposta → teknisyen_ad (zimmet, iş emri, not ve olay için de aynı) | app_user |

Doğal anahtarlar benzersizlik kısıtı olarak korunur; ilişkiler kısa ve değişmeyen tamsayı anahtarlarla kurulur.

### 3NF ilişkileri (şemanın tamamı)

```text
app_user(id, email, full_name, password_hash, role, is_active, created_at, token_version)
company(id, name, city, address, phone, email)
person(id, company_id, full_name, title, phone, email)
device_category(id, name, calibration_interval_months)
device(id, serial_no, name, category_id, manufacturer, model, location, purchase_date, warranty_end, calibration_interval_months, next_calibration_due, status, notes)
assignment(id, device_id, user_id, person_id, purpose, assigned_at, due_date, returned_at, return_note, created_by)
calibration(id, device_id, technician_id, performed_on, result, certificate_no, next_due, note)
service_order(id, device_id, technician_id, kind, status, description, resolution, opened_at, closed_at)
service_note(service_order_id, line_no, author_id, body, created_at)
device_event(id, device_id, event_type, detail, actor_id, created_at)
```

`token_version` parola değiştirme için sonradan eklenen bir güvenlik alanıdır ve yalnız `id` değerine bağlıdır.

| İlişki | Aday anahtarlar | Diğer alanların bağlı olduğu belirleyici |
|---|---|---|
| app_user | id; lower(email) | anahtar |
| company | id; name | anahtar |
| person | id | anahtar |
| device_category | id; name | anahtar |
| device | id; serial_no | anahtar |
| assignment | id | anahtar |
| calibration | id; certificate_no | anahtar |
| service_order | id | anahtar |
| service_note | (service_order_id, line_no) | anahtarın tamamı |
| device_event | id | anahtar |

## Kararlar ve bilinçli tekrarlar

- **`device.status` ve `device.next_calibration_due`** zimmet, iş emri ve kalibrasyon kayıtlarından türetilebilir.
  Aynı ilişki içinde geçişli bağımlılık oluşturmazlar; ilişkiler arası **denetimli tekrardır**. Listeleme ve
  süzme kolaylığı için saklanır, yalnız trigger'lar günceller, tutarlılığı aşağıdaki sorgularla denetlenir.
- **`calibration.next_due`** kayıt anındaki aralıkla hesaplanan anlık değerdir. Kategori aralığı sonradan değişse de
  verilmiş sertifikanın geçerliliği değişmez; bu yüzden `performed_on` ve `device_id` değerlerine işlevsel olarak
  bağlı değildir.
- **`manufacturer`, `model`** serbest metindir; model kodunun üreticiyi belirlediği varsayılmaz. Bir model kataloğu
  gerekirse ayrı ilişki olmalıdır.
- **`device_event.detail`** olay anındaki değerlerin metin kopyasıdır (örneğin seri numarası). Günlük kaydı sonradan
  değişmemesi için kaynağa bağlanmaz.

## Doğrulama sorguları

Her sorgu ihlalleri döndürür; hepsinin **boş** dönmesi beklenir.

Birincil anahtarı olmayan tablo:

```sql
SELECT t.table_name FROM information_schema.tables t
WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
  AND NOT EXISTS (SELECT 1 FROM information_schema.table_constraints c
                  WHERE c.table_schema = t.table_schema AND c.table_name = t.table_name AND c.constraint_type = 'PRIMARY KEY')
```

1NF, atomik olmayan sütun türü:

```sql
SELECT table_name, column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND data_type IN ('ARRAY', 'USER-DEFINED', 'json', 'jsonb', 'xml')
```

2NF, `service_note` dışında bileşik anahtarlı tablo (kısmi bağımlılık yalnız bileşik anahtarda olabilir):

```sql
SELECT c.relname FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid
WHERE k.contype = 'p' AND c.relnamespace = 'public'::regnamespace AND cardinality(k.conkey) > 1 AND c.relname <> 'service_note'
```

Belgedeki aday anahtar veritabanında benzersiz değilse:

```sql
SELECT v.index_name FROM (VALUES ('ux_app_user_email'), ('company_name_key'), ('device_category_name_key'),
                                 ('device_serial_no_key'), ('calibration_certificate_no_key'), ('service_note_pkey')) AS v (index_name)
WHERE NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid = to_regclass(v.index_name) AND i.indisunique)
```

Kayıpsız birleşim: ayrılan ilişkiler birleştirildiğinde kalibrasyon formunun satır sayısı değişmemeli:

```sql
SELECT 'kalibrasyon' AS form WHERE (SELECT count(*) FROM calibration) <> (
    SELECT count(*) FROM calibration k
    JOIN device d ON d.id = k.device_id
    JOIN device_category c ON c.id = d.category_id
    JOIN app_user u ON u.id = k.technician_id)
UNION ALL
SELECT 'servis notu' WHERE (SELECT count(*) FROM service_note) <> (
    SELECT count(*) FROM service_note n
    JOIN service_order s ON s.id = n.service_order_id
    JOIN device d ON d.id = s.device_id
    JOIN app_user u ON u.id = n.author_id)
```

Denetimli tekrar, cihaz durumu kaynak kayıtlarla çelişmemeli:

```sql
SELECT d.serial_no, d.status FROM device d
WHERE d.status <> 'retired' AND d.status <> CASE
    WHEN EXISTS (SELECT 1 FROM assignment a WHERE a.device_id = d.id AND a.returned_at IS NULL) THEN 'assigned'
    WHEN EXISTS (SELECT 1 FROM service_order s WHERE s.device_id = d.id AND s.closed_at IS NULL) THEN 'maintenance'
    ELSE fn_idle_status(d.id) END
```

Denetimli tekrar, sonraki kalibrasyon tarihi en son kayıtla aynı olmalı:

```sql
SELECT d.serial_no FROM device d
WHERE d.next_calibration_due IS DISTINCT FROM
    (SELECT k.next_due FROM calibration k WHERE k.device_id = d.id ORDER BY k.performed_on DESC, k.id DESC LIMIT 1)
```
