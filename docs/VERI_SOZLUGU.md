# Veri sözlüğü

Çalışan şemadan üretilir (`SchemaDocsTests`); elle düzenlenmez.

## app_user

Uygulamaya giriş yapan personel.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | Personel numarası. |
| email | text | hayır |  |  | Giriş adresi; büyük/küçük harf ayrımı olmadan benzersiz. |
| full_name | text | hayır |  |  | Ad soyad. |
| password_hash | text | hayır |  |  | Parolanın tuzlanmış PBKDF2 özeti. |
| role | text | hayır |  |  | Yetki: admin ya da technician. |
| is_active | boolean | hayır |  | true | Pasif hesap giriş yapamaz. |
| created_at | timestamptz | hayır |  | now() | Hesabın açıldığı an. |
| token_version | integer | hayır |  | 1 | Parola değişince artar; eski oturumları geçersiz kılar. |

Kısıtlar:

- `app_user_full_name_check`: `CHECK ((btrim(full_name) <> ''))`
- `app_user_role_check`: `CHECK ((role = ANY (ARRAY['admin', 'technician'])))`
- `app_user_token_version_check`: `CHECK ((token_version > 0))`
- `app_user_pkey`: `PRIMARY KEY (id)`
- `CREATE UNIQUE INDEX ux_app_user_email ON app_user USING btree (lower(email))`

## company

Cihaz teslim edilen firmalar.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | Firma numarası. |
| name | text | hayır | UQ |  | Firma adı; benzersiz. |
| city | text | evet |  |  | Şehir. |
| address | text | evet |  |  | Adres. |
| phone | text | evet |  |  | Telefon. |
| email | text | evet |  |  | E-posta. |

Kısıtlar:

- `company_name_check`: `CHECK ((btrim(name) <> ''))`
- `company_pkey`: `PRIMARY KEY (id)`
- `company_name_key`: `UNIQUE (name)`

## person

Firma yetkilileri.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | Yetkili numarası. |
| company_id | integer | hayır | FK |  | Çalıştığı firma. |
| full_name | text | hayır |  |  | Ad soyad. |
| title | text | evet |  |  | Görevi. |
| phone | text | evet |  |  | Telefon. |
| email | text | evet |  |  | E-posta. |

Kısıtlar:

- `person_full_name_check`: `CHECK ((btrim(full_name) <> ''))`
- `person_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE RESTRICT`
- `person_pkey`: `PRIMARY KEY (id)`
- `CREATE INDEX ix_person_company ON person USING btree (company_id)`

## device_category

Cihaz türleri ve varsayılan kalibrasyon aralığı.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | Kategori numarası. |
| name | text | hayır | UQ |  | Kategori adı; benzersiz. |
| calibration_interval_months | integer | hayır |  | 12 | Varsayılan kalibrasyon aralığı (ay). |

Kısıtlar:

- `device_category_calibration_interval_months_check`: `CHECK ((calibration_interval_months > 0))`
- `device_category_name_check`: `CHECK ((btrim(name) <> ''))`
- `device_category_pkey`: `PRIMARY KEY (id)`
- `device_category_name_key`: `UNIQUE (name)`

## device

Ölçüm cihazı envanteri.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | Cihaz numarası. |
| serial_no | text | hayır | UQ |  | Envanter seri numarası; benzersiz. |
| name | text | hayır |  |  | Cihaz adı. |
| category_id | integer | hayır | FK |  | Kategorisi. |
| manufacturer | text | evet |  |  | Üretici (serbest metin). |
| model | text | evet |  |  | Model (serbest metin). |
| location | text | evet |  |  | Bulunduğu yer. |
| purchase_date | date | evet |  |  | Alım tarihi. |
| warranty_end | date | evet |  |  | Garanti bitişi; alımdan önce olamaz. |
| calibration_interval_months | integer | evet |  |  | Cihaza özel aralık; boşsa kategorinin aralığı. |
| next_calibration_due | date | evet |  |  | Son kalibrasyonun geçerlilik tarihi (trigger yazar). |
| status | text | hayır |  | 'available' | available, assigned, maintenance, out_of_service, retired (trigger yönetir). |
| notes | text | evet |  |  | Notlar. |

Kısıtlar:

- `ck_device_warranty`: `CHECK (((warranty_end IS NULL) OR (purchase_date IS NULL) OR (warranty_end >= purchase_date)))`
- `device_calibration_interval_months_check`: `CHECK ((calibration_interval_months > 0))`
- `device_name_check`: `CHECK ((btrim(name) <> ''))`
- `device_serial_no_check`: `CHECK ((btrim(serial_no) <> ''))`
- `device_status_check`: `CHECK ((status = ANY (ARRAY['available', 'assigned', 'maintenance', 'out_of_service', 'retired'])))`
- `device_category_id_fkey`: `FOREIGN KEY (category_id) REFERENCES device_category(id) ON DELETE RESTRICT`
- `device_pkey`: `PRIMARY KEY (id)`
- `device_serial_no_key`: `UNIQUE (serial_no)`
- `CREATE INDEX ix_device_category ON device USING btree (category_id)`

## assignment

Zimmet ve teslim hareketleri.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | Zimmet numarası. |
| device_id | integer | hayır | FK |  | Teslim edilen cihaz. |
| user_id | integer | evet | FK |  | Teslim alan personel (yetkiliyle birlikte dolamaz). |
| person_id | integer | evet | FK |  | Teslim alan firma yetkilisi. |
| purpose | text | evet |  |  | Teslim amacı. |
| assigned_at | timestamptz | hayır |  | now() | Teslim anı. |
| due_date | date | evet |  |  | Beklenen iade tarihi. |
| returned_at | timestamptz | evet |  |  | İade anı; boşsa cihaz hâlâ teslimde. |
| return_note | text | evet |  |  | İade notu. |
| created_by | integer | hayır | FK |  | İşlemi yapan personel. |

Kısıtlar:

- `ck_assignment_holder`: `CHECK ((num_nonnulls(user_id, person_id) = 1))`
- `ck_assignment_return`: `CHECK (((returned_at IS NULL) OR (returned_at >= assigned_at)))`
- `assignment_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES app_user(id) ON DELETE RESTRICT`
- `assignment_device_id_fkey`: `FOREIGN KEY (device_id) REFERENCES device(id) ON DELETE RESTRICT`
- `assignment_person_id_fkey`: `FOREIGN KEY (person_id) REFERENCES person(id) ON DELETE RESTRICT`
- `assignment_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE RESTRICT`
- `assignment_pkey`: `PRIMARY KEY (id)`
- `CREATE UNIQUE INDEX ux_assignment_open ON assignment USING btree (device_id) WHERE (returned_at IS NULL)`

## calibration

Kalibrasyon kayıtları.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | Kayıt numarası. |
| device_id | integer | hayır | FK |  | Kalibre edilen cihaz. |
| technician_id | integer | hayır | FK |  | Kalibrasyonu yapan personel. |
| performed_on | date | hayır |  |  | Kalibrasyon tarihi. |
| result | text | hayır |  |  | pass, adjusted ya da fail. |
| certificate_no | text | hayır | UQ |  | Sertifika numarası; benzersiz. |
| next_due | date | hayır |  |  | Geçerlilik tarihi; kayıt anındaki aralıkla hesaplanır. |
| note | text | evet |  |  | Not. |

Kısıtlar:

- `calibration_certificate_no_check`: `CHECK ((btrim(certificate_no) <> ''))`
- `calibration_result_check`: `CHECK ((result = ANY (ARRAY['pass', 'adjusted', 'fail'])))`
- `ck_calibration_due`: `CHECK ((next_due > performed_on))`
- `calibration_device_id_fkey`: `FOREIGN KEY (device_id) REFERENCES device(id) ON DELETE RESTRICT`
- `calibration_technician_id_fkey`: `FOREIGN KEY (technician_id) REFERENCES app_user(id) ON DELETE RESTRICT`
- `calibration_pkey`: `PRIMARY KEY (id)`
- `calibration_certificate_no_key`: `UNIQUE (certificate_no)`
- `CREATE INDEX ix_calibration_device ON calibration USING btree (device_id)`

## service_order

Bakım ve onarım iş emirleri.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | integer | hayır | PK | identity | İş emri numarası. |
| device_id | integer | hayır | FK |  | İlgili cihaz. |
| technician_id | integer | evet | FK |  | Sorumlu personel. |
| kind | text | hayır |  |  | maintenance (bakım) ya da repair (onarım). |
| status | text | hayır |  | 'open' | open, in_progress, completed, cancelled. |
| description | text | hayır |  |  | Yapılacak iş ya da arıza. |
| resolution | text | evet |  |  | Yapılan işlem. |
| opened_at | timestamptz | hayır |  | now() | Açılış anı. |
| closed_at | timestamptz | evet |  |  | Kapanış anı; açık iş emrinde boş. |

Kısıtlar:

- `ck_service_order_closed`: `CHECK (((closed_at IS NULL) = (status = ANY (ARRAY['open', 'in_progress']))))`
- `service_order_description_check`: `CHECK ((btrim(description) <> ''))`
- `service_order_kind_check`: `CHECK ((kind = ANY (ARRAY['maintenance', 'repair'])))`
- `service_order_status_check`: `CHECK ((status = ANY (ARRAY['open', 'in_progress', 'completed', 'cancelled'])))`
- `service_order_device_id_fkey`: `FOREIGN KEY (device_id) REFERENCES device(id) ON DELETE RESTRICT`
- `service_order_technician_id_fkey`: `FOREIGN KEY (technician_id) REFERENCES app_user(id) ON DELETE RESTRICT`
- `service_order_pkey`: `PRIMARY KEY (id)`
- `CREATE UNIQUE INDEX ux_service_order_open ON service_order USING btree (device_id) WHERE (closed_at IS NULL)`

## service_note

İş emrine düşülen satır satır notlar (zayıf varlık).

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| service_order_id | integer | hayır | PK, FK |  | Bağlı iş emri. |
| line_no | integer | hayır | PK |  | İş emri içindeki sıra numarası. |
| author_id | integer | hayır | FK |  | Notu yazan. |
| body | text | hayır |  |  | Not metni. |
| created_at | timestamptz | hayır |  | now() | Yazılma anı. |

Kısıtlar:

- `service_note_body_check`: `CHECK ((btrim(body) <> ''))`
- `service_note_line_no_check`: `CHECK ((line_no > 0))`
- `service_note_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES app_user(id) ON DELETE RESTRICT`
- `service_note_service_order_id_fkey`: `FOREIGN KEY (service_order_id) REFERENCES service_order(id) ON DELETE CASCADE`
- `service_note_pkey`: `PRIMARY KEY (service_order_id, line_no)`

## device_event

Cihaz geçmişi; yalnız trigger'lar yazar, değiştirilemez.

| Sütun | Tür | Boş olabilir | Anahtar | Varsayılan | Açıklama |
|---|---|---|---|---|---|
| id | bigint | hayır | PK | identity | Olay numarası. |
| device_id | integer | hayır | FK |  | İlgili cihaz. |
| event_type | text | hayır |  |  | Olay türü. |
| detail | text | evet |  |  | Olay ayrıntısı. |
| actor_id | integer | evet | FK |  | İşlemi yapan personel. |
| created_at | timestamptz | hayır |  | now() | Kayıt anı. |

Kısıtlar:

- `device_event_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES app_user(id) ON DELETE SET NULL`
- `device_event_device_id_fkey`: `FOREIGN KEY (device_id) REFERENCES device(id) ON DELETE CASCADE`
- `device_event_pkey`: `PRIMARY KEY (id)`
- `CREATE INDEX ix_device_event_device ON device_event USING btree (device_id, id)`
