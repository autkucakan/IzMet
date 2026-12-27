-- Stored procedure'ler ve sorgu fonksiyonu.

CREATE PROCEDURE sp_assign_device(p_device integer, p_user integer, p_person integer, p_due date, p_purpose text,
                                  p_actor integer, INOUT p_assignment_id integer DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM set_config('izmet.actor_id', p_actor::text, true);
    IF p_due IS NOT NULL AND p_due < current_date THEN
        RAISE EXCEPTION 'due_date_in_past';
    END IF;
    INSERT INTO assignment (device_id, user_id, person_id, due_date, purpose, created_by)
    VALUES (p_device, p_user, p_person, p_due, p_purpose, p_actor)
    RETURNING id INTO p_assignment_id;
END $$;

CREATE PROCEDURE sp_return_device(p_assignment integer, p_note text, p_actor integer)
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM set_config('izmet.actor_id', p_actor::text, true);
    UPDATE assignment SET returned_at = now(), return_note = p_note WHERE id = p_assignment AND returned_at IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'assignment_not_open';
    END IF;
END $$;

CREATE PROCEDURE sp_record_calibration(p_device integer, p_performed_on date, p_result text, p_certificate_no text,
                                       p_note text, p_actor integer, INOUT p_calibration_id integer DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE v_months integer;
BEGIN
    PERFORM set_config('izmet.actor_id', p_actor::text, true);
    IF p_performed_on > current_date THEN
        RAISE EXCEPTION 'calibration_in_future';
    END IF;
    -- Cihaza özel süre yoksa kategorinin süresi kullanılır.
    SELECT COALESCE(d.calibration_interval_months, c.calibration_interval_months) INTO v_months
    FROM device d JOIN device_category c ON c.id = d.category_id
    WHERE d.id = p_device;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'device_not_found';
    END IF;
    INSERT INTO calibration (device_id, technician_id, performed_on, result, certificate_no, next_due, note)
    VALUES (p_device, p_actor, p_performed_on, p_result, p_certificate_no,
            (p_performed_on + make_interval(months => v_months))::date, p_note)
    RETURNING id INTO p_calibration_id;
END $$;

CREATE PROCEDURE sp_close_service_order(p_order integer, p_status text, p_resolution text, p_actor integer)
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM set_config('izmet.actor_id', p_actor::text, true);
    IF p_status NOT IN ('completed', 'cancelled') THEN
        RAISE EXCEPTION 'invalid_status';
    END IF;
    IF p_status = 'completed' AND COALESCE(btrim(p_resolution), '') = '' THEN
        RAISE EXCEPTION 'resolution_required';
    END IF;
    UPDATE service_order SET status = p_status, resolution = p_resolution, closed_at = now()
    WHERE id = p_order AND closed_at IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'order_not_open';
    END IF;
END $$;

-- Kalibrasyonu gecikmiş ya da verilen gün içinde dolacak cihazlar.
CREATE FUNCTION fn_calibration_due(p_days integer)
RETURNS TABLE (device_id integer, serial_no text, name text, category text, next_due date, days_left integer)
LANGUAGE sql STABLE AS $$
    SELECT d.id, d.serial_no, d.name, c.name, d.next_calibration_due, (d.next_calibration_due - current_date)
    FROM device d JOIN device_category c ON c.id = d.category_id
    WHERE d.status <> 'retired' AND d.next_calibration_due <= current_date + p_days
    ORDER BY d.next_calibration_due
$$;
