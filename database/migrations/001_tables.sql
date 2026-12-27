-- İzMet fiziksel tasarım: tablolar ve kısıtlar.

CREATE TABLE app_user (
    id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         text        NOT NULL,
    full_name     text        NOT NULL CHECK (btrim(full_name) <> ''),
    password_hash text        NOT NULL,
    role          text        NOT NULL CHECK (role IN ('admin', 'technician')),
    is_active     boolean     NOT NULL DEFAULT true,
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_app_user_email ON app_user (lower(email));

CREATE TABLE company (
    id      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name    text NOT NULL UNIQUE CHECK (btrim(name) <> ''),
    city    text,
    address text,
    phone   text,
    email   text
);

CREATE TABLE person (
    id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id integer NOT NULL REFERENCES company (id) ON DELETE RESTRICT,
    full_name  text    NOT NULL CHECK (btrim(full_name) <> ''),
    title      text,
    phone      text,
    email      text
);
CREATE INDEX ix_person_company ON person (company_id);

CREATE TABLE device_category (
    id                          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name                        text    NOT NULL UNIQUE CHECK (btrim(name) <> ''),
    calibration_interval_months integer NOT NULL DEFAULT 12 CHECK (calibration_interval_months > 0)
);

CREATE TABLE device (
    id                          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    serial_no                   text    NOT NULL UNIQUE CHECK (btrim(serial_no) <> ''),
    name                        text    NOT NULL CHECK (btrim(name) <> ''),
    category_id                 integer NOT NULL REFERENCES device_category (id) ON DELETE RESTRICT,
    manufacturer                text,
    model                       text,
    location                    text,
    purchase_date               date,
    warranty_end                date,
    calibration_interval_months integer CHECK (calibration_interval_months > 0),
    next_calibration_due        date,
    status                      text    NOT NULL DEFAULT 'available'
                                CHECK (status IN ('available', 'assigned', 'maintenance', 'out_of_service', 'retired')),
    notes                       text,
    CONSTRAINT ck_device_warranty CHECK (warranty_end IS NULL OR purchase_date IS NULL OR warranty_end >= purchase_date)
);
CREATE INDEX ix_device_category ON device (category_id);

-- Zimmet / teslim: cihaz ya bir personele ya da bir firma yetkilisine verilir.
CREATE TABLE assignment (
    id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    device_id   integer     NOT NULL REFERENCES device (id) ON DELETE RESTRICT,
    user_id     integer     REFERENCES app_user (id) ON DELETE RESTRICT,
    person_id   integer     REFERENCES person (id) ON DELETE RESTRICT,
    purpose     text,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    due_date    date,
    returned_at timestamptz,
    return_note text,
    created_by  integer     NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    CONSTRAINT ck_assignment_holder CHECK (num_nonnulls(user_id, person_id) = 1),
    CONSTRAINT ck_assignment_return CHECK (returned_at IS NULL OR returned_at >= assigned_at)
);
CREATE UNIQUE INDEX ux_assignment_open ON assignment (device_id) WHERE returned_at IS NULL;

CREATE TABLE calibration (
    id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    device_id      integer NOT NULL REFERENCES device (id) ON DELETE RESTRICT,
    technician_id  integer NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    performed_on   date    NOT NULL,
    result         text    NOT NULL CHECK (result IN ('pass', 'adjusted', 'fail')),
    certificate_no text    NOT NULL UNIQUE CHECK (btrim(certificate_no) <> ''),
    next_due       date    NOT NULL,
    note           text,
    CONSTRAINT ck_calibration_due CHECK (next_due > performed_on)
);
CREATE INDEX ix_calibration_device ON calibration (device_id);

-- Bakım ve teknik servis iş emri.
CREATE TABLE service_order (
    id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    device_id     integer     NOT NULL REFERENCES device (id) ON DELETE RESTRICT,
    technician_id integer     REFERENCES app_user (id) ON DELETE RESTRICT,
    kind          text        NOT NULL CHECK (kind IN ('maintenance', 'repair')),
    status        text        NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
    description   text        NOT NULL CHECK (btrim(description) <> ''),
    resolution    text,
    opened_at     timestamptz NOT NULL DEFAULT now(),
    closed_at     timestamptz,
    CONSTRAINT ck_service_order_closed CHECK ((closed_at IS NULL) = (status IN ('open', 'in_progress')))
);
CREATE UNIQUE INDEX ux_service_order_open ON service_order (device_id) WHERE closed_at IS NULL;

-- Zayıf varlık: satır numarası yalnız bağlı olduğu iş emri içinde anlamlıdır.
CREATE TABLE service_note (
    service_order_id integer     NOT NULL REFERENCES service_order (id) ON DELETE CASCADE,
    line_no          integer     NOT NULL CHECK (line_no > 0),
    author_id        integer     NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    body             text        NOT NULL CHECK (btrim(body) <> ''),
    created_at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (service_order_id, line_no)
);

-- Cihaz geçmişi: yalnız trigger'lar yazar.
CREATE TABLE device_event (
    id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    device_id  integer     NOT NULL REFERENCES device (id) ON DELETE CASCADE,
    event_type text        NOT NULL,
    detail     text,
    actor_id   integer     REFERENCES app_user (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_device_event_device ON device_event (device_id, id);
