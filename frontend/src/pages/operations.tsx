import i18n from "i18next";

import { api, list, options } from "../api/client";
import { FormModal } from "../components/FormModal";
import { today } from "../format";
import type { Row } from "../types";

const staffOptions = async () => (await api<Row[]>("/staff")).map((u) => ({ value: String(u.id), label: u.full_name }));
// Tüm cihazlar durumlarıyla listelenir; uygun olmayan bir işlemi veritabanı trigger'ı reddeder.
const deviceOptions = () => async () =>
  (await list("/devices", { page_size: 200 })).items.map((d) => ({ value: String(d.id), label: `${d.serial_no} · ${d.name} (${i18n.t(`status.${d.status}`)})` }));

interface ModalProps { deviceId?: number; onDone: () => void; onClose: () => void }

export function AssignModal({ deviceId, onDone, onClose }: ModalProps) {
  return (
    <FormModal title={i18n.t("assignments.add")} onClose={onClose} initial={{ device_id: deviceId, holder: "user" }}
      fields={[
        ...(deviceId ? [] : [{ name: "device_id", type: "select" as const, required: true, options: deviceOptions() }]),
        { name: "holder", type: "select", required: true, options: ["user", "person"].map((v) => ({ value: v, label: i18n.t(`assignments.holder_${v}`) })) },
        { name: "user_id", type: "select", required: true, options: staffOptions, visible: (v) => v.holder === "user" },
        { name: "person_id", type: "select", required: true, visible: (v) => v.holder === "person",
          options: () => options("/people", (p) => `${p.full_name} · ${p.company_name}`) },
        { name: "due_date", type: "date" },
        { name: "purpose", type: "textarea" }
      ]}
      onSubmit={async ({ holder: _holder, ...values }) => {
        await api("/assignments", { method: "POST", body: { device_id: deviceId, ...values } });
        onDone();
      }} />
  );
}

export function ReturnModal({ assignment, onDone, onClose }: { assignment: Row; onDone: () => void; onClose: () => void }) {
  return (
    <FormModal title={i18n.t("assignments.returnTitle", { serial: assignment.serial_no })} fields={[{ name: "note", type: "textarea" }]} onClose={onClose}
      onSubmit={async (values) => { await api(`/assignments/${assignment.id}/return`, { method: "POST", body: values }); onDone(); }} />
  );
}

export function CalibrationModal({ deviceId, onDone, onClose }: ModalProps) {
  return (
    <FormModal title={i18n.t("calibrations.add")} onClose={onClose} initial={{ device_id: deviceId, performed_on: today() }}
      fields={[
        ...(deviceId ? [] : [{ name: "device_id", type: "select" as const, required: true, options: deviceOptions() }]),
        { name: "performed_on", type: "date", required: true },
        { name: "result", type: "select", required: true, options: ["pass", "adjusted", "fail"].map((v) => ({ value: v, label: i18n.t(`result.${v}`) })) },
        { name: "certificate_no", required: true },
        { name: "note", type: "textarea" }
      ]}
      onSubmit={async (values) => { await api("/calibrations", { method: "POST", body: { device_id: deviceId, ...values } }); onDone(); }} />
  );
}

export const KINDS = ["maintenance", "repair"];
export const orderFields = () => [
  { name: "kind", type: "select" as const, required: true, options: KINDS.map((v) => ({ value: v, label: i18n.t(`kind.${v}`) })) },
  { name: "technician_id", type: "select" as const, options: staffOptions },
  { name: "description", type: "textarea" as const, required: true }
];

export function ServiceOrderModal({ deviceId, onDone, onClose }: ModalProps) {
  return (
    <FormModal title={i18n.t("orders.add")} onClose={onClose} initial={{ device_id: deviceId }}
      fields={[
        ...(deviceId ? [] : [{ name: "device_id", type: "select" as const, required: true, options: deviceOptions() }]),
        ...orderFields()
      ]}
      onSubmit={async (values) => { await api("/service-orders", { method: "POST", body: { device_id: deviceId, ...values } }); onDone(); }} />
  );
}
