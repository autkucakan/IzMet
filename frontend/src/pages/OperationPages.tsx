import { useState } from "react";
import { useTranslation } from "react-i18next";

import { list } from "../api/client";
import { MaterialIcon } from "../components/Icon";
import { PAGE_SIZE, PageHeader, Pagination, useFilters } from "../components/Page";
import { useLoad } from "../useLoad";
import { AssignModal, CalibrationModal, ServiceOrderModal } from "./operations";
import { AssignmentTable, CalibrationTable, OrderTable } from "./tables";

function usePaged(path: string, extra: Record<string, string> = {}) {
  const filters = useFilters();
  const params = { ...extra, page: filters.page, page_size: PAGE_SIZE };
  const load = useLoad(`${path}|${JSON.stringify(params)}`, (signal) => list(path, params, signal));
  return { ...load, filters };
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="btn-primary" onClick={onClick}><MaterialIcon name="add" />{label}</button>;
}

export function AssignmentsPage() {
  const { t } = useTranslation();
  const open = useFilters().get("open");
  const { data, error, reload, filters } = usePaged("/assignments", { open });
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title={t("assignments.title")} actions={<AddButton label={t("assignments.add")} onClick={() => setAdding(true)} />} />
      <label className="mb-3 flex items-center gap-2">
        <input type="checkbox" checked={open === "true"} onChange={(e) => filters.set("open", e.target.checked ? "true" : "")} />
        {t("assignments.onlyOpen")}
      </label>
      <AssignmentTable rows={data?.items} error={error} onChange={reload} />
      <Pagination page={filters.page} total={data?.total} onPage={(p) => filters.set("page", p)} />
      {adding && <AssignModal onDone={reload} onClose={() => setAdding(false)} />}
    </>
  );
}

export function CalibrationsPage() {
  const { t } = useTranslation();
  const { data, error, reload, filters } = usePaged("/calibrations");
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title={t("calibrations.title")} actions={<AddButton label={t("calibrations.add")} onClick={() => setAdding(true)} />} />
      <CalibrationTable rows={data?.items} error={error} onChange={reload} />
      <Pagination page={filters.page} total={data?.total} onPage={(p) => filters.set("page", p)} />
      {adding && <CalibrationModal onDone={reload} onClose={() => setAdding(false)} />}
    </>
  );
}

export function ServiceOrdersPage() {
  const { t } = useTranslation();
  const status = useFilters().get("status");
  const { data, error, reload, filters } = usePaged("/service-orders", { status });
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title={t("orders.title")} actions={<AddButton label={t("orders.add")} onClick={() => setAdding(true)} />} />
      <select className="field mb-3 w-auto" aria-label={t("fields.status")} value={status} onChange={(e) => filters.set("status", e.target.value)}>
        <option value="">{t("devices.allStatuses")}</option>
        {["open", "in_progress", "completed", "cancelled"].map((s) => <option key={s} value={s}>{t(`orderStatus.${s}`)}</option>)}
      </select>
      <OrderTable rows={data?.items} error={error} />
      <Pagination page={filters.page} total={data?.total} onPage={(p) => filters.set("page", p)} />
      {adding && <ServiceOrderModal onDone={reload} onClose={() => setAdding(false)} />}
    </>
  );
}
