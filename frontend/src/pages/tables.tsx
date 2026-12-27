import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { type Column, DataTable, IconButton } from "../components/Page";
import { useConfirm } from "../components/useConfirm";
import { formatDate, formatDateTime, today } from "../format";
import type { Row } from "../types";
import { ReturnModal } from "./operations";

const deviceColumn = (header: string): Column<Row> => ({
  header,
  cell: (r) => <><Link className="link num" to={`/devices/${r.device_id}`}>{r.serial_no}</Link><span className="block text-meta text-ink-3">{r.device_name}</span></>
});

interface TableProps { rows?: Row[]; error?: unknown; onChange: () => void; hideDevice?: boolean }

export function AssignmentTable({ rows, error, onChange, hideDevice }: TableProps) {
  const { t } = useTranslation();
  const [returning, setReturning] = useState<Row | null>(null);
  const columns: Column<Row>[] = [
    ...(hideDevice ? [] : [deviceColumn(t("fields.device_id"))]),
    { header: t("assignments.holder"), cell: (r) => <>{r.holder_name}{r.company_name && <span className="block text-meta text-ink-3">{r.company_name}</span>}</> },
    { header: t("assignments.assignedAt"), cell: (r) => formatDateTime(r.assigned_at) },
    { header: t("fields.due_date"), cell: (r) => <span className={!r.returned_at && r.due_date && r.due_date < today() ? "font-medium text-out" : ""}>{formatDate(r.due_date)}</span> },
    { header: t("assignments.returnedAt"), cell: (r) => (r.returned_at ? formatDateTime(r.returned_at) : <span className="font-medium text-blue">{t("assignments.open")}</span>) },
    { header: t("fields.purpose"), cell: (r) => r.purpose ?? "—" }
  ];
  return (
    <>
      <DataTable columns={columns} rows={rows} error={error} rowKey={(r) => r.id}
        actions={(r) => !r.returned_at && <button type="button" className="btn-secondary" onClick={() => setReturning(r)}>{t("assignments.return")}</button>} />
      {returning && <ReturnModal assignment={returning} onDone={onChange} onClose={() => setReturning(null)} />}
    </>
  );
}

export function CalibrationTable({ rows, error, onChange, hideDevice }: TableProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const confirm = useConfirm();
  const columns: Column<Row>[] = [
    ...(hideDevice ? [] : [deviceColumn(t("fields.device_id"))]),
    { header: t("fields.certificate_no"), cell: (r) => <span className="num">{r.certificate_no}</span> },
    { header: t("fields.performed_on"), cell: (r) => formatDate(r.performed_on) },
    { header: t("fields.result"), cell: (r) => <span className={r.result === "fail" ? "font-medium text-out" : ""}>{t(`result.${r.result}`)}</span> },
    { header: t("calibrations.nextDue"), cell: (r) => formatDate(r.next_due) },
    { header: t("fields.technician_id"), cell: (r) => r.technician_name },
    { header: t("fields.note"), cell: (r) => r.note ?? "—" }
  ];
  return (
    <>
      <DataTable columns={columns} rows={rows} error={error} rowKey={(r) => r.id}
        actions={user?.role === "admin" ? (r) => <IconButton icon="delete" label={t("common.delete")} onClick={() => confirm.ask({
          title: t("common.deleteTitle", { name: r.certificate_no }),
          description: t("calibrations.deleteBody"),
          run: async () => { await api(`/calibrations/${r.id}`, { method: "DELETE" }); onChange(); }
        })} /> : undefined} />
      {confirm.dialog}
    </>
  );
}

export function OrderTable({ rows, error, hideDevice }: Omit<TableProps, "onChange">) {
  const { t } = useTranslation();
  const columns: Column<Row>[] = [
    { header: t("orders.number"), cell: (r) => <Link className="link num" to={`/service-orders/${r.id}`}>#{r.id}</Link> },
    ...(hideDevice ? [] : [deviceColumn(t("fields.device_id"))]),
    { header: t("fields.kind"), cell: (r) => t(`kind.${r.kind}`) },
    { header: t("fields.status"), cell: (r) => t(`orderStatus.${r.status}`) },
    { header: t("fields.technician_id"), cell: (r) => r.technician_name ?? "—" },
    { header: t("orders.openedAt"), cell: (r) => formatDateTime(r.opened_at) },
    { header: t("fields.description"), cell: (r) => <span className="line-clamp-2">{r.description}</span> }
  ];
  return <DataTable columns={columns} rows={rows} error={error} rowKey={(r) => r.id} />;
}
