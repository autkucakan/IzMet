-- Kurgusal demo verisi. Kişi, firma, cihaz ve üretici adlarının tamamı uydurmadır.
-- Yalnız boş veritabanına, uygulamanın demo hesapları eklendikten sonra yüklenir.
-- Geçmiş kayıtlar da trigger ve stored procedure'lerden geçer; tarihler bugüne göredir.

INSERT INTO device_category (name, calibration_interval_months) VALUES
    ('Boyut ölçüm', 12), ('Elektriksel ölçüm', 12), ('Sıcaklık ve nem', 6), ('Basınç', 12), ('Kütle', 24), ('Akış', 12);

INSERT INTO company (name, city, address, phone, email) VALUES
    ('Örnek Makine A.Ş.', 'Ankara', 'Deneme Sanayi Sitesi 1', '+90 312 000 00 01', 'iletisim@ornek-makine.example'),
    ('Deneme Gıda Ltd. Şti.', 'İzmir', 'Kurgu Caddesi 2', '+90 232 000 00 02', 'bilgi@deneme-gida.example'),
    ('Kurgu Enerji A.Ş.', 'Konya', 'Taslak Bulvarı 3', '+90 332 000 00 03', 'info@kurgu-enerji.example'),
    ('Taslak Lojistik A.Ş.', 'Bursa', 'Varsayım Sokak 4', '+90 224 000 00 04', 'info@taslak-lojistik.example');

INSERT INTO person (company_id, full_name, title, phone, email) VALUES
    (1, 'Ali Örnek', 'Kalite Sorumlusu', '+90 500 000 00 11', 'ali@ornek-makine.example'),
    (2, 'Ayşe Deneme', 'Laboratuvar Şefi', '+90 500 000 00 12', 'ayse@deneme-gida.example'),
    (3, 'Can Kurgu', 'Bakım Mühendisi', '+90 500 000 00 13', 'can@kurgu-enerji.example'),
    (1, 'Derya Taslak', 'Üretim Şefi', '+90 500 000 00 14', 'derya@ornek-makine.example'),
    (2, 'Ece Varsayım', 'Satın Alma Uzmanı', '+90 500 000 00 15', 'ece@deneme-gida.example');

SELECT set_config('izmet.actor_id', (SELECT id::text FROM app_user WHERE email = 'teknik@izmet.example'), true);

INSERT INTO device (serial_no, name, category_id, manufacturer, model, location, purchase_date, warranty_end)
SELECT v.serial_no, v.name, c.id, v.manufacturer, v.model, v.location, current_date - v.age, current_date - v.age + 730
FROM (VALUES
    ('OM-0001', 'Dijital kumpas 150 mm', 'Boyut ölçüm', 'Misal Ölçüm', 'DK-150', 'Depo A', 700),
    ('OM-0002', 'Mikrometre 25 mm', 'Boyut ölçüm', 'Misal Ölçüm', 'MK-25', 'Depo A', 900),
    ('EL-0001', 'Dijital multimetre', 'Elektriksel ölçüm', 'Varsayım Elektronik', 'VM-90', 'Atölye', 500),
    ('SN-0001', 'Sıcaklık ve nem kaydedici', 'Sıcaklık ve nem', 'Farazi Sensör', 'SK-2', 'Laboratuvar', 400),
    ('BS-0001', 'Referans manometre', 'Basınç', 'Farazi Sensör', 'RM-10', 'Laboratuvar', 1100),
    ('KT-0001', 'Analitik terazi', 'Kütle', 'Varsayım Elektronik', 'AT-220', 'Laboratuvar', 300),
    ('BS-0002', 'Basınç kalibratörü', 'Basınç', 'Farazi Sensör', 'BK-40', 'Atölye', 800),
    ('EL-0002', 'Yalıtım test cihazı', 'Elektriksel ölçüm', 'Varsayım Elektronik', 'YT-5', 'Atölye', 650),
    ('OM-0003', 'Yükseklik mihengiri', 'Boyut ölçüm', 'Misal Ölçüm', 'YM-600', 'Kalite odası', 1500),
    ('SN-0002', 'Kızılötesi termometre', 'Sıcaklık ve nem', 'Farazi Sensör', 'IR-8', 'Depo B', 200),
    ('KT-0002', 'Baskül 150 kg', 'Kütle', 'Misal Ölçüm', 'BK-150', 'Sevkiyat', 1800),
    ('OM-0004', 'Komparatör saati', 'Boyut ölçüm', 'Misal Ölçüm', 'KS-10', 'Depo A', 90)
) AS v (serial_no, name, category, manufacturer, model, location, age)
JOIN device_category c ON c.name = v.category
ORDER BY array_position(ARRAY['OM-0001','OM-0002','EL-0001','SN-0001','BS-0001','KT-0001','BS-0002','EL-0002','OM-0003','SN-0002','KT-0002','OM-0004'], v.serial_no);

-- Kalibrasyonlar: güncel, gecikmiş (OM-0002), yaklaşan (EL-0001), ayarlanmış ve başarısız (BS-0002) örnekler.
-- BS-0001 ile OM-0004 bilerek kalibre edilmemiştir.
DO $$
DECLARE
    r record;
    v_tech integer := (SELECT id FROM app_user WHERE email = 'teknik@izmet.example');
    v_tech2 integer := (SELECT id FROM app_user WHERE email = 'teknik2@izmet.example');
    v_device integer;
    v_actor integer;
    v_id integer;  -- procedure'ün INOUT bağımsız değişkeni
BEGIN
    FOR r IN SELECT * FROM (VALUES
        ('OM-0001', 530, 'pass', NULL), ('OM-0001', 165, 'pass', NULL),
        ('OM-0002', 380, 'adjusted', 'Sıfır ayarı yapıldı'),
        ('EL-0001', 345, 'pass', NULL),
        ('SN-0001', 90, 'pass', NULL),
        ('KT-0001', 60, 'pass', NULL),
        ('BS-0002', 400, 'pass', NULL), ('BS-0002', 20, 'fail', 'Sapma tolerans dışında'),
        ('EL-0002', 100, 'pass', NULL),
        ('OM-0003', 200, 'adjusted', 'Referans yüzey düzeltildi'),
        ('SN-0002', 30, 'pass', NULL),
        ('KT-0002', 700, 'pass', NULL)
    ) AS v (serial_no, days_ago, result, note)
    ORDER BY days_ago DESC
    LOOP
        -- CALL bağımsız değişkeninde alt sorgu kullanılamaz.
        SELECT id INTO v_device FROM device WHERE serial_no = r.serial_no;
        v_actor := CASE WHEN r.days_ago % 2 = 0 THEN v_tech ELSE v_tech2 END;
        CALL sp_record_calibration(v_device, current_date - r.days_ago, r.result,
            'DEMO-' || r.serial_no || '-' || r.days_ago, r.note::text, v_actor, v_id);
    END LOOP;
END $$;

-- İade edilmiş zimmetler.
INSERT INTO assignment (device_id, user_id, person_id, purpose, assigned_at, due_date, created_by)
SELECT d.id, NULL, 1, 'Hat denetimi', now() - interval '120 days', current_date - 100, u.id
FROM device d, app_user u WHERE d.serial_no = 'OM-0001' AND u.email = 'teknik@izmet.example';
INSERT INTO assignment (device_id, user_id, person_id, purpose, assigned_at, due_date, created_by)
SELECT d.id, h.id, NULL, 'Saha ölçümü', now() - interval '80 days', current_date - 70, u.id
FROM device d, app_user u, app_user h
WHERE d.serial_no = 'EL-0001' AND u.email = 'yonetici@izmet.example' AND h.email = 'teknik2@izmet.example';
UPDATE assignment SET returned_at = assigned_at + interval '12 days', return_note = 'Sağlam teslim alındı';

-- Açık zimmetler: biri gecikmiş, biri personelde, biri firma yetkilisinde.
INSERT INTO assignment (device_id, user_id, person_id, purpose, assigned_at, due_date, created_by)
SELECT d.id, NULL, 2, 'Süreç doğrulama', now() - interval '45 days', current_date - 10, u.id
FROM device d, app_user u WHERE d.serial_no = 'SN-0001' AND u.email = 'teknik@izmet.example';

DO $$
DECLARE
    v_tech integer := (SELECT id FROM app_user WHERE email = 'teknik@izmet.example');
    v_caliper integer := (SELECT id FROM device WHERE serial_no = 'OM-0001');
    v_scale integer := (SELECT id FROM device WHERE serial_no = 'KT-0001');
    v_due date := current_date + 14;
    v_loan_due date := current_date + 30;
    v_id integer;
BEGIN
    CALL sp_assign_device(v_caliper, v_tech, NULL, v_due, 'Üretim kontrolü', v_tech, v_id);
    v_id := NULL;
    CALL sp_assign_device(v_scale, NULL, 3, v_loan_due, 'Ödünç teslim', v_tech, v_id);
END $$;

-- İş emirleri: tamamlanmış, iptal edilmiş, açık ve işlemde.
DO $$
DECLARE
    v_admin integer := (SELECT id FROM app_user WHERE email = 'yonetici@izmet.example');
    v_tech integer := (SELECT id FROM app_user WHERE email = 'teknik@izmet.example');
    v_tech2 integer := (SELECT id FROM app_user WHERE email = 'teknik2@izmet.example');
    v_order integer;
BEGIN
    INSERT INTO service_order (device_id, technician_id, kind, description, opened_at)
    SELECT id, v_tech2, 'repair', 'Ekran okunmuyor', now() - interval '200 days' FROM device WHERE serial_no = 'EL-0002'
    RETURNING id INTO v_order;
    INSERT INTO service_note (service_order_id, line_no, author_id, body) VALUES
        (v_order, 1, v_tech2, 'Ekran bağlantısı kontrol edildi'), (v_order, 2, v_tech2, 'Bağlantı kablosu değiştirildi');
    CALL sp_close_service_order(v_order, 'completed', 'Kablo değiştirildi, test edildi', v_tech2);

    INSERT INTO service_order (device_id, technician_id, kind, description, opened_at)
    SELECT id, v_tech, 'maintenance', 'Yıllık bakım', now() - interval '60 days' FROM device WHERE serial_no = 'KT-0002'
    RETURNING id INTO v_order;
    CALL sp_close_service_order(v_order, 'cancelled', 'Cihaz üretimde olduğu için ertelendi', v_admin);

    PERFORM set_config('izmet.actor_id', v_tech::text, true);
    INSERT INTO service_order (device_id, technician_id, kind, description, opened_at)
    SELECT id, v_tech, 'repair', 'Açma düğmesi arızalı', now() - interval '6 days' FROM device WHERE serial_no = 'EL-0002'
    RETURNING id INTO v_order;
    INSERT INTO service_note (service_order_id, line_no, author_id, body) VALUES (v_order, 1, v_tech, 'Yedek parça bekleniyor');

    INSERT INTO service_order (device_id, technician_id, kind, status, description, opened_at)
    SELECT id, v_tech2, 'maintenance', 'in_progress', 'Kılavuz temizliği ve yağlama', now() - interval '3 days'
    FROM device WHERE serial_no = 'OM-0003';
END $$;

-- Hizmet dışı bırakılmış cihaz.
SELECT set_config('izmet.actor_id', (SELECT id::text FROM app_user WHERE email = 'yonetici@izmet.example'), true);
UPDATE device SET status = 'retired', notes = 'Ekonomik ömrünü tamamladı' WHERE serial_no = 'KT-0002';
