-- Kurgusal örnek veriler. Kişi, firma, cihaz ve üretici adlarının tamamı uydurmadır.
-- `dotnet run -- seed` yalnız boş veritabanında çalıştırır; kullanıcılar uygulama tarafından eklenir.

INSERT INTO device_category (name, calibration_interval_months) VALUES
    ('Boyut ölçüm', 12), ('Elektriksel ölçüm', 12), ('Sıcaklık ve nem', 6), ('Basınç', 12), ('Kütle', 24);

INSERT INTO company (name, city, address, phone, email) VALUES
    ('Örnek Makine A.Ş.', 'Ankara', 'Deneme Sanayi Sitesi 1', '+90 312 000 00 01', 'iletisim@ornek-makine.example'),
    ('Deneme Gıda Ltd. Şti.', 'İzmir', 'Kurgu Caddesi 2', '+90 232 000 00 02', 'bilgi@deneme-gida.example'),
    ('Kurgu Enerji A.Ş.', 'Konya', 'Taslak Bulvarı 3', '+90 332 000 00 03', 'info@kurgu-enerji.example');

INSERT INTO person (company_id, full_name, title, phone, email) VALUES
    (1, 'Ali Örnek', 'Kalite Sorumlusu', '+90 500 000 00 11', 'ali@ornek-makine.example'),
    (2, 'Ayşe Deneme', 'Laboratuvar Şefi', '+90 500 000 00 12', 'ayse@deneme-gida.example'),
    (3, 'Can Kurgu', 'Bakım Mühendisi', '+90 500 000 00 13', 'can@kurgu-enerji.example');

INSERT INTO device (serial_no, name, category_id, manufacturer, model, location, purchase_date, warranty_end, next_calibration_due) VALUES
    ('OM-0001', 'Dijital kumpas 150 mm', 1, 'Misal Ölçüm', 'DK-150', 'Depo A', '2025-02-10', '2027-02-10', current_date + 200),
    ('OM-0002', 'Mikrometre 25 mm', 1, 'Misal Ölçüm', 'MK-25', 'Depo A', '2024-05-03', '2026-05-03', current_date - 15),
    ('EL-0001', 'Dijital multimetre', 2, 'Varsayım Elektronik', 'VM-90', 'Atölye', '2025-09-21', '2027-09-21', current_date + 20),
    ('SN-0001', 'Sıcaklık ve nem kaydedici', 3, 'Farazi Sensör', 'SK-2', 'Laboratuvar', '2026-01-15', '2028-01-15', current_date + 90),
    ('BS-0001', 'Referans manometre', 4, 'Farazi Sensör', 'RM-10', 'Laboratuvar', '2023-11-30', '2025-11-30', NULL),
    ('KT-0001', 'Analitik terazi', 5, 'Varsayım Elektronik', 'AT-220', 'Laboratuvar', '2026-06-01', '2028-06-01', current_date + 400);
