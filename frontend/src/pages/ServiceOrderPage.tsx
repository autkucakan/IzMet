import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { FormModal } from "../components/FormModal";
import { IconButton, PageHeader } from "../components/Page";
import { useToast } from "../components/ui/ToastProvider";
import { useConfirm } from "../components/useConfirm";
import { errorText, formatDateTime } from "../format";
import type { Row } from "../types";
import { useLoad } from "../useLoad";
import { orderFields } from "./operations";

export function ServiceOrderPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();
  const id = Number(useParams().id);
  const { data, error, reload } = useLoad(`order:${id}`, (signal) => api<Row>(`/service-orders/${id}`, { signal }));
  const [modal, setModal] = useState<"edit" | "close" | null>(null);
  const [note, setNote] = useState("");
  const confirm = useConfirm();

  if (error) return <p role="alert" className="border-l-2 border-out pl-3 text-out">{errorText(t, error)}</p>;
  if (!data) return <div aria-busy="true" className="skeleton h-40" />;
  const open = !data.closed_at;

  async function addNote(event: FormEvent) {
    event.preventDefault();
    if (!note.trim()) return;
    try {
      await api(`/service-orders/${id}/notes`, { method: "POST", body: { body: note } });
      setNote("");
      reload();
    } catch (e) {
      toast.error(errorText(t, e));
    }
  }

  const facts: [string, React.ReactNode][] = [
    [t("fields.device_id"), <Link className="link" to={`/devices/${data.device_id}`}>{data.serial_no} · {data.device_name}</Link>],
    [t("fields.kind"), t(`kind.${data.kind}`)],
    [t("fields.status"), t(`orderStatus.${data.status}`)],
    [t("fields.technician_id"), data.technician_name ?? "—"],
    [t("orders.openedAt"), formatDateTime(data.opened_at)],
    [t("orders.closedAt"), formatDateTime(data.closed_at)],
    [t("fields.description"), data.description],
    [t("fields.resolution"), data.resolution ?? "—"]
  ];

  return (
    <>
      <Link className="link text-meta" to="/service-orders">{t("orders.back")}</Link>
      <PageHeader title={`${t("orders.one")} #${data.id}`} actions={open && <>
        <button type="button" className="btn-primary" onClick={() => setModal("close")}>{t("orders.close")}</button>
        <button type="button" className="btn-secondary" onClick={() => setModal("edit")}>{t("common.edit")}</button>
      </>} />
      <dl className="grid gap-x-6 gap-y-3 border-y border-rule bg-paper px-3 py-4 sm:grid-cols-3">
        {facts.map(([label, value]) => <div key={label}><dt className="text-label text-ink-3">{label}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd></div>)}
      </dl>

      <h2 className="mb-2 mt-6 text-section">{t("orders.notes")}</h2>
      <ol className="divide-y divide-rule border-y border-rule bg-paper">
        {(data.notes as Row[]).map((n) => (
          <li key={n.line_no} className="flex items-start gap-3 px-3 py-2">
            <span className="num w-6 text-ink-3">{n.line_no}</span>
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap break-words">{n.body}</p>
              <p className="text-meta text-ink-3">{n.author_name} · {formatDateTime(n.created_at)}</p>
            </div>
            {user?.role === "admin" && <IconButton icon="delete" label={t("common.delete")} onClick={() => confirm.ask({
              title: t("common.deleteTitle", { name: `#${n.line_no}` }),
              run: async () => { await api(`/service-orders/${id}/notes/${n.line_no}`, { method: "DELETE" }); reload(); }
            })} />}
          </li>
        ))}
        {data.notes.length === 0 && <li className="px-3 py-4 text-ink-3">{t("common.empty")}</li>}
      </ol>
      <form onSubmit={addNote} className="mt-3 flex max-w-prose items-end gap-2">
        <div className="flex-1">
          <label htmlFor="note" className="field-label">{t("orders.newNote")}</label>
          <textarea id="note" className="field" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <button type="submit" className="btn-secondary">{t("common.add")}</button>
      </form>

      {modal === "edit" && <FormModal title={t("orders.edit")} initial={data} onClose={() => setModal(null)}
        fields={[...orderFields(), { name: "status", type: "select", required: true, options: ["open", "in_progress"].map((v) => ({ value: v, label: t(`orderStatus.${v}`) })) }]}
        onSubmit={async (values) => { await api(`/service-orders/${id}`, { method: "PUT", body: values }); reload(); }} />}
      {modal === "close" && <FormModal title={t("orders.close")} initial={{ status: "completed" }} onClose={() => setModal(null)}
        fields={[
          { name: "status", type: "select", required: true, options: ["completed", "cancelled"].map((v) => ({ value: v, label: t(`orderStatus.${v}`) })) },
          { name: "resolution", type: "textarea", required: false }
        ]}
        onSubmit={async (values) => { await api(`/service-orders/${id}/close`, { method: "POST", body: values }); reload(); }} />}
      {confirm.dialog}
    </>
  );
}
