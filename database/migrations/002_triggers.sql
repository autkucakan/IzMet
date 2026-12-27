-- İş kuralları veritabanında uygulanır. Uygulama, işlemi yapan kullanıcıyı `izmet.actor_id` ile bildirir.

CREATE FUNCTION fn_actor_id() RETURNS integer LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting('izmet.actor_id', true), '')::integer
$$;

CREATE FUNCTION fn_log_device_event(p_device integer, p_type text, p_detail text) RETURNS void LANGUAGE sql AS $$
    INSERT INTO device_event (device_id, event_type, detail, actor_id) VALUES (p_device, p_type, p_detail, fn_actor_id())
$$;

-- Boşa çıkan cihazın durumu: son kalibrasyonu başarısızsa kullanım dışı kalır.
CREATE FUNCTION fn_idle_status(p_device integer) RETURNS text LANGUAGE sql STABLE AS $$
    SELECT CASE WHEN (SELECT result FROM calibration WHERE device_id = p_device ORDER BY performed_on DESC, id DESC LIMIT 1) = 'fail'
                THEN 'out_of_service' ELSE 'available' END
$$;

-- 1) Cihaz kaydı ve durum değişiklikleri geçmişe yazılır; açık zimmet/iş emri varken çelişen durum reddedilir.
CREATE FUNCTION trg_device_status_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status IN ('available', 'retired', 'out_of_service')
       AND EXISTS (SELECT 1 FROM assignment WHERE device_id = NEW.id AND returned_at IS NULL) THEN
        RAISE EXCEPTION 'device_is_assigned';
    END IF;
    IF NEW.status IN ('available', 'retired', 'assigned')
       AND EXISTS (SELECT 1 FROM service_order WHERE device_id = NEW.id AND closed_at IS NULL) THEN
        RAISE EXCEPTION 'device_in_service';
    END IF;
    IF NEW.status = 'assigned' AND NOT EXISTS (SELECT 1 FROM assignment WHERE device_id = NEW.id AND returned_at IS NULL) THEN
        RAISE EXCEPTION 'device_not_assigned';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER device_status_guard BEFORE UPDATE OF status ON device
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION trg_device_status_guard();

CREATE FUNCTION trg_device_log() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM fn_log_device_event(NEW.id, 'created', NEW.serial_no);
    ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
        PERFORM fn_log_device_event(NEW.id, 'status_changed', OLD.status || ' -> ' || NEW.status);
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER device_log AFTER INSERT OR UPDATE ON device FOR EACH ROW EXECUTE FUNCTION trg_device_log();

-- 2) Yalnız kullanılabilir cihaz zimmetlenir; zimmet ve iade cihaz durumunu günceller.
CREATE FUNCTION trg_assignment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_status text;
BEGIN
    SELECT status INTO v_status FROM device WHERE id = NEW.device_id FOR UPDATE;
    IF v_status <> 'available' THEN
        RAISE EXCEPTION 'device_not_available';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER assignment_guard BEFORE INSERT ON assignment FOR EACH ROW EXECUTE FUNCTION trg_assignment_guard();

CREATE FUNCTION trg_assignment_apply() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.returned_at IS NULL THEN
        UPDATE device SET status = 'assigned' WHERE id = NEW.device_id;
        PERFORM fn_log_device_event(NEW.device_id, 'assigned', NEW.purpose);
    ELSIF TG_OP = 'UPDATE' AND OLD.returned_at IS NULL AND NEW.returned_at IS NOT NULL THEN
        UPDATE device SET status = fn_idle_status(NEW.device_id) WHERE id = NEW.device_id;
        PERFORM fn_log_device_event(NEW.device_id, 'returned', NEW.return_note);
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER assignment_apply AFTER INSERT OR UPDATE ON assignment FOR EACH ROW EXECUTE FUNCTION trg_assignment_apply();

-- 3) Kalibrasyon kaydı sonraki kalibrasyon tarihini ve gerekiyorsa cihaz durumunu günceller.
CREATE FUNCTION trg_calibration_apply() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_device integer := COALESCE(NEW.device_id, OLD.device_id);
BEGIN
    UPDATE device SET next_calibration_due =
        (SELECT next_due FROM calibration WHERE device_id = v_device ORDER BY performed_on DESC, id DESC LIMIT 1)
    WHERE id = v_device;
    IF TG_OP = 'INSERT' THEN
        PERFORM fn_log_device_event(v_device, 'calibrated', NEW.certificate_no || ' (' || NEW.result || ')');
    END IF;
    -- Boştaki cihazın durumu en güncel kalibrasyon sonucunu izler (kayıt silinince de).
    UPDATE device SET status = fn_idle_status(v_device) WHERE id = v_device AND status IN ('available', 'out_of_service');
    RETURN NULL;
END $$;
CREATE TRIGGER calibration_apply AFTER INSERT OR UPDATE OR DELETE ON calibration
    FOR EACH ROW EXECUTE FUNCTION trg_calibration_apply();

-- 4) İş emri açılınca cihaz bakıma alınır, kapanınca kullanıma döner. Zimmetli cihaz önce iade edilir.
CREATE FUNCTION trg_service_order_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_status text;
BEGIN
    SELECT status INTO v_status FROM device WHERE id = NEW.device_id FOR UPDATE;
    IF v_status = 'assigned' THEN
        RAISE EXCEPTION 'device_is_assigned';
    ELSIF v_status = 'retired' THEN
        RAISE EXCEPTION 'device_retired';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER service_order_guard BEFORE INSERT ON service_order FOR EACH ROW EXECUTE FUNCTION trg_service_order_guard();

CREATE FUNCTION trg_service_order_apply() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.closed_at IS NULL THEN
        UPDATE device SET status = 'maintenance' WHERE id = NEW.device_id;
        PERFORM fn_log_device_event(NEW.device_id, 'service_opened', NEW.description);
    ELSIF TG_OP = 'UPDATE' AND OLD.closed_at IS NULL AND NEW.closed_at IS NOT NULL THEN
        UPDATE device SET status = fn_idle_status(NEW.device_id) WHERE id = NEW.device_id AND status = 'maintenance';
        PERFORM fn_log_device_event(NEW.device_id, 'service_closed', COALESCE(NEW.resolution, NEW.status));
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER service_order_apply AFTER INSERT OR UPDATE ON service_order
    FOR EACH ROW EXECUTE FUNCTION trg_service_order_apply();

-- 5) Cihaz geçmişi değiştirilemez; yalnız cihazın kendisi silinirse birlikte silinir.
CREATE FUNCTION trg_device_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM device WHERE id = OLD.device_id) THEN
        RETURN OLD;
    END IF;
    -- Kullanıcı silinirken ON DELETE SET NULL yalnız actor_id alanını boşaltır.
    IF TG_OP = 'UPDATE' AND NEW.actor_id IS NULL
       AND (NEW.device_id, NEW.event_type, NEW.detail, NEW.created_at) IS NOT DISTINCT FROM
           (OLD.device_id, OLD.event_type, OLD.detail, OLD.created_at) THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'history_is_append_only';
END $$;
CREATE TRIGGER device_event_append_only BEFORE UPDATE OR DELETE ON device_event
    FOR EACH ROW EXECUTE FUNCTION trg_device_event_append_only();
