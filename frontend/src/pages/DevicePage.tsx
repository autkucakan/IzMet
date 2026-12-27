import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";

import { api, list } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { FormModal } from "../components/FormModal";
import { DataTable, PageHeader, StatusTag } from "../components/Page";
import { useConfirm } from "../components/useConfirm";
import { errorText, formatDate, formatDateTime } from "../format";
import type { Row } from "../types";
import { useLoad } from "../useLoad";
import { AssignModal, CalibrationModal, ServiceOrderModal } from "./operations";
import { deviceFields } from "./resources";
import { AssignmentTable, CalibrationTable, OrderTable } from "./tables";

/** One device with everything that happened to it. The history table is written by database triggers. */
export function DevicePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const id = Number(useParams().id);
  const { data, error, reload } = useLoad(`device:${id}`, async (signal) => {
    const [device, assignments, calibrations, orders, events] = await Promise.all([
      api<Row>(`/devices/${id}`, { signal }),
      list("/assignments", { device_id: id, page_size: 200 }, signal),
      list("/calibrations", { device_id: id, page_size: 200 }, signal),
      list("/service-orders", { device_id: id, page_size: 200 }, signal),
      api<Row[]>(`/devices/${id}/events`, { signal })
    ]);
    return { device, assignments: assignments.items, calibrations: calibrations.items, orders: orders.items, events };
  });
  const [modal, setModal] = useState<"edit" | "assign" | "calibrate" | "service" | null>(null);
  const confirm = useConfirm();

  if (error) return <p role="alert" className="border-l-2 border-out pl-3 text-out">{errorText(t, error)}</p>;
  if (!data) return <div aria-busy="true" className="skeleton h-40" />;
  const { device } = data;
  const close = () => setModal(null);
  const retired = device.status === "retired";
  // Trigger'lar durum ve sonuç kodlarını yazar; ekranda seçilen dildeki karşılıkları gösterilir.
  const eventDetail = (r: Row) => {
    if (r.event_type === "status_changed") return String(r.detail).split(" -> ").map((s) => t(`status.${s}`)).join(" → ");
    if (r.event_type === "calibrated") return String(r.detail).replace(/\((pass|adjusted|fail)\)$/, (_, result) => `(${t(`result.${result}`)})`);
    if (r.detail === "cancelled") return t("orderStatus.cancelled");
    return r.detail ?? "—";
  };

  const facts: [string, React.ReactNode][] = [
    ["status", <StatusTag status={device.status} />],
    ["category_id", device.category_name],
    ["manufacturer", device.manufacturer],
    ["model", device.model],
    ["location", device.location],
    ["purchase_date", formatDate(device.purchase_date)],
    ["warranty_end", formatDate(device.warranty_end)],
    ["next_calibration_due", formatDate(device.next_calibration_due)],
    ["notes", device.notes]
  ];

  return (
    <>
      <Link className="link text-meta" to="/devices">{t("devices.back")}</Link>
      <PageHeader title={device.name} description={device.serial_no} actions={<>
        <button type="button" className="btn-primary" disabled={device.status !== "available"} onClick={() => setModal("assign")}>{t("assignments.add")}</button>
        <button type="button" className="btn-secondary" disabled={retired} onClick={() => setModal("calibrate")}>{t("calibrations.add")}</button>
        <button type="button" className="btn-secondary" disabled={retired || device.status === "assigned" || device.status === "maintenance"} onClick={() => setModal("service")}>{t("orders.add")}</button>
        <button type="button" className="btn-secondary" onClick={() => setModal("edit")}>{t("common.edit")}</button>
        {user?.role === "admin" && <button type="button" className="btn-quiet" onClick={() => confirm.ask({
          title: t(retired ? "devices.reactivate" : "devices.retire"),
          run: async () => { await api(`/devices/${id}/${retired ? "reactivate" : "retire"}`, { method: "POST" }); reload(); }
        })}>{t(retired ? "devices.reactivate" : "devices.retire")}</button>}
      </>} />

      <dl className="grid gap-x-6 gap-y-3 border-y border-rule bg-paper px-3 py-4 sm:grid-cols-3">
        {facts.map(([name, value]) => (
          <div key={name}><dt className="text-label text-ink-3">{t(`fields.${name}`)}</dt><dd className="break-words">{value ?? "—"}</dd></div>
        ))}
      </dl>

      <h2 className="mb-2 mt-6 text-section">{t("assignments.title")}</h2>
      <AssignmentTable rows={data.assignments} onChange={reload} hideDevice />
      <h2 className="mb-2 mt-6 text-section">{t("calibrations.title")}</h2>
      <CalibrationTable rows={data.calibrations} onChange={reload} hideDevice />
      <h2 className="mb-2 mt-6 text-section">{t("orders.title")}</h2>
      <OrderTable rows={data.orders} hideDevice />
      <h2 className="text-section mt-6">{t("devices.history")}</h2>
      <p className="mb-2 text-meta text-ink-3">{t("devices.historyNote")}</p>
      <DataTable rows={data.events} rowKey={(r) => r.id} columns={[
        { header: t("devices.when"), cell: (r) => formatDateTime(r.created_at) },
        { header: t("devices.event"), cell: (r) => t(`event.${r.event_type}`) },
        { header: t("devices.detail"), cell: (r) => eventDetail(r) },
        { header: t("devices.actor"), cell: (r) => r.actor_name ?? "—" }
      ]} />

      {modal === "edit" && <FormModal title={t("devices.edit")} fields={deviceFields()} initial={device} onClose={close}
        onSubmit={async (values) => { await api(`/devices/${id}`, { method: "PUT", body: values }); reload(); }} />}
      {modal === "assign" && <AssignModal deviceId={id} onDone={reload} onClose={close} />}
      {modal === "calibrate" && <CalibrationModal deviceId={id} onDone={reload} onClose={close} />}
      {modal === "service" && <ServiceOrderModal deviceId={id} onDone={reload} onClose={close} />}
      {confirm.dialog}
    </>
  );
}
