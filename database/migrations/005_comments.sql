-- Veri sözlüğünün kaynağı: açıklamalar şemanın parçasıdır.

COMMENT ON TABLE app_user IS 'Uygulamaya giriş yapan personel.';
COMMENT ON COLUMN app_user.id IS 'Personel numarası.';
COMMENT ON COLUMN app_user.email IS 'Giriş adresi; büyük/küçük harf ayrımı olmadan benzersiz.';
COMMENT ON COLUMN app_user.full_name IS 'Ad soyad.';
COMMENT ON COLUMN app_user.password_hash IS 'Parolanın tuzlanmış PBKDF2 özeti.';
COMMENT ON COLUMN app_user.role IS 'Yetki: admin ya da technician.';
COMMENT ON COLUMN app_user.is_active IS 'Pasif hesap giriş yapamaz.';
COMMENT ON COLUMN app_user.created_at IS 'Hesabın açıldığı an.';
COMMENT ON COLUMN app_user.token_version IS 'Parola değişince artar; eski oturumları geçersiz kılar.';

COMMENT ON TABLE company IS 'Cihaz teslim edilen firmalar.';
COMMENT ON COLUMN company.id IS 'Firma numarası.';
COMMENT ON COLUMN company.name IS 'Firma adı; benzersiz.';
COMMENT ON COLUMN company.city IS 'Şehir.';
COMMENT ON COLUMN company.address IS 'Adres.';
COMMENT ON COLUMN company.phone IS 'Telefon.';
COMMENT ON COLUMN company.email IS 'E-posta.';

COMMENT ON TABLE person IS 'Firma yetkilileri.';
COMMENT ON COLUMN person.id IS 'Yetkili numarası.';
COMMENT ON COLUMN person.company_id IS 'Çalıştığı firma.';
COMMENT ON COLUMN person.full_name IS 'Ad soyad.';
COMMENT ON COLUMN person.title IS 'Görevi.';
COMMENT ON COLUMN person.phone IS 'Telefon.';
COMMENT ON COLUMN person.email IS 'E-posta.';

COMMENT ON TABLE device_category IS 'Cihaz türleri ve varsayılan kalibrasyon aralığı.';
COMMENT ON COLUMN device_category.id IS 'Kategori numarası.';
COMMENT ON COLUMN device_category.name IS 'Kategori adı; benzersiz.';
COMMENT ON COLUMN device_category.calibration_interval_months IS 'Varsayılan kalibrasyon aralığı (ay).';

COMMENT ON TABLE device IS 'Ölçüm cihazı envanteri.';
COMMENT ON COLUMN device.id IS 'Cihaz numarası.';
COMMENT ON COLUMN device.serial_no IS 'Envanter seri numarası; benzersiz.';
COMMENT ON COLUMN device.name IS 'Cihaz adı.';
COMMENT ON COLUMN device.category_id IS 'Kategorisi.';
COMMENT ON COLUMN device.manufacturer IS 'Üretici (serbest metin).';
COMMENT ON COLUMN device.model IS 'Model (serbest metin).';
COMMENT ON COLUMN device.location IS 'Bulunduğu yer.';
COMMENT ON COLUMN device.purchase_date IS 'Alım tarihi.';
COMMENT ON COLUMN device.warranty_end IS 'Garanti bitişi; alımdan önce olamaz.';
COMMENT ON COLUMN device.calibration_interval_months IS 'Cihaza özel aralık; boşsa kategorinin aralığı.';
COMMENT ON COLUMN device.next_calibration_due IS 'Son kalibrasyonun geçerlilik tarihi (trigger yazar).';
COMMENT ON COLUMN device.status IS 'available, assigned, maintenance, out_of_service, retired (trigger yönetir).';
COMMENT ON COLUMN device.notes IS 'Notlar.';

COMMENT ON TABLE assignment IS 'Zimmet ve teslim hareketleri.';
COMMENT ON COLUMN assignment.id IS 'Zimmet numarası.';
COMMENT ON COLUMN assignment.device_id IS 'Teslim edilen cihaz.';
COMMENT ON COLUMN assignment.user_id IS 'Teslim alan personel (yetkiliyle birlikte dolamaz).';
COMMENT ON COLUMN assignment.person_id IS 'Teslim alan firma yetkilisi.';
COMMENT ON COLUMN assignment.purpose IS 'Teslim amacı.';
COMMENT ON COLUMN assignment.assigned_at IS 'Teslim anı.';
COMMENT ON COLUMN assignment.due_date IS 'Beklenen iade tarihi.';
COMMENT ON COLUMN assignment.returned_at IS 'İade anı; boşsa cihaz hâlâ teslimde.';
COMMENT ON COLUMN assignment.return_note IS 'İade notu.';
COMMENT ON COLUMN assignment.created_by IS 'İşlemi yapan personel.';

COMMENT ON TABLE calibration IS 'Kalibrasyon kayıtları.';
COMMENT ON COLUMN calibration.id IS 'Kayıt numarası.';
COMMENT ON COLUMN calibration.device_id IS 'Kalibre edilen cihaz.';
COMMENT ON COLUMN calibration.technician_id IS 'Kalibrasyonu yapan personel.';
COMMENT ON COLUMN calibration.performed_on IS 'Kalibrasyon tarihi.';
COMMENT ON COLUMN calibration.result IS 'pass, adjusted ya da fail.';
COMMENT ON COLUMN calibration.certificate_no IS 'Sertifika numarası; benzersiz.';
COMMENT ON COLUMN calibration.next_due IS 'Geçerlilik tarihi; kayıt anındaki aralıkla hesaplanır.';
COMMENT ON COLUMN calibration.note IS 'Not.';

COMMENT ON TABLE service_order IS 'Bakım ve onarım iş emirleri.';
COMMENT ON COLUMN service_order.id IS 'İş emri numarası.';
COMMENT ON COLUMN service_order.device_id IS 'İlgili cihaz.';
COMMENT ON COLUMN service_order.technician_id IS 'Sorumlu personel.';
COMMENT ON COLUMN service_order.kind IS 'maintenance (bakım) ya da repair (onarım).';
COMMENT ON COLUMN service_order.status IS 'open, in_progress, completed, cancelled.';
COMMENT ON COLUMN service_order.description IS 'Yapılacak iş ya da arıza.';
COMMENT ON COLUMN service_order.resolution IS 'Yapılan işlem.';
COMMENT ON COLUMN service_order.opened_at IS 'Açılış anı.';
COMMENT ON COLUMN service_order.closed_at IS 'Kapanış anı; açık iş emrinde boş.';

COMMENT ON TABLE service_note IS 'İş emrine düşülen satır satır notlar (zayıf varlık).';
COMMENT ON COLUMN service_note.service_order_id IS 'Bağlı iş emri.';
COMMENT ON COLUMN service_note.line_no IS 'İş emri içindeki sıra numarası.';
COMMENT ON COLUMN service_note.author_id IS 'Notu yazan.';
COMMENT ON COLUMN service_note.body IS 'Not metni.';
COMMENT ON COLUMN service_note.created_at IS 'Yazılma anı.';

COMMENT ON TABLE device_event IS 'Cihaz geçmişi; yalnız trigger''lar yazar, değiştirilemez.';
COMMENT ON COLUMN device_event.id IS 'Olay numarası.';
COMMENT ON COLUMN device_event.device_id IS 'İlgili cihaz.';
COMMENT ON COLUMN device_event.event_type IS 'Olay türü.';
COMMENT ON COLUMN device_event.detail IS 'Olay ayrıntısı.';
COMMENT ON COLUMN device_event.actor_id IS 'İşlemi yapan personel.';
COMMENT ON COLUMN device_event.created_at IS 'Kayıt anı.';

COMMENT ON TABLE schema_migration IS 'Uygulanan migration dosyaları (uygulamanın iç tablosu).';
COMMENT ON COLUMN schema_migration.name IS 'Dosya adı.';
COMMENT ON COLUMN schema_migration.applied_at IS 'Uygulandığı an.';
