import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import { DataTable, PageHeader } from "../components/Page";
import { formatDate } from "../format";
import type { Row } from "../types";
import { useLoad } from "../useLoad";

const COUNTS = [
  ["devices", "/devices"], ["available", "/devices?status=available"], ["assigned", "/devices?status=assigned"],
  ["maintenance", "/devices?status=maintenance"], ["out_of_service", "/devices?status=out_of_service"], ["calibration_due", "/database"]
] as const;

export function DashboardPage() {
  const { t } = useTranslation();
  const counts = useLoad("dashboard", (signal) => api<Record<string, number>>("/dashboard", { signal }));
  const due = useLoad("due", (signal) => api<Row[]>("/database/queries/calibration_due?value=30", { signal }));
  return (
    <>
      <PageHeader title={t("dashboard.title")} />
      <ul className="grid grid-cols-2 gap-px border border-rule bg-rule sm:grid-cols-3 xl:grid-cols-6">
        {COUNTS.map(([key, to]) => (
          <li key={key} className="bg-paper">
            <Link to={to} className="block px-3 py-3 hover:bg-ground">
              <span className="block text-label text-ink-3">{t(`dashboard.${key}`)}</span>
              <span className="num text-title">{counts.data?.[key] ?? "—"}</span>
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="mb-2 mt-6 text-section">{t("dashboard.dueTitle")}</h2>
      <DataTable rows={due.data} error={due.error} rowKey={(r) => r.device_id} columns={[
        { header: t("fields.serial_no"), cell: (r) => <Link className="link num" to={`/devices/${r.device_id}`}>{r.serial_no}</Link> },
        { header: t("fields.name"), cell: (r) => r.name },
        { header: t("fields.category_id"), cell: (r) => r.category },
        { header: t("fields.next_calibration_due"), cell: (r) => formatDate(r.next_due) },
        { header: t("dashboard.daysLeft"), numeric: true, cell: (r) => <span className={r.days_left < 0 ? "font-medium text-out" : ""}>{r.days_left}</span> }
      ]} />
    </>
  );
}
