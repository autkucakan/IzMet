import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { api, list } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { FormModal, type FormField } from "../components/FormModal";
import { MaterialIcon } from "../components/Icon";
import { type Column, DataTable, IconButton, PAGE_SIZE, PageHeader, Pagination, SearchBox, useFilters } from "../components/Page";
import { useConfirm } from "../components/useConfirm";
import type { Row } from "../types";
import { useLoad } from "../useLoad";

export interface CrudConfig {
  /** API path and i18n namespace, e.g. "companies". */
  name: "companies" | "people" | "categories" | "devices" | "users";
  columns: (t: (key: string) => string) => Column<Row>[];
  fields: (editing: boolean) => FormField[];
  label: (row: Row) => string;
  /** Only administrators may add and edit (deleting is always administrator-only). */
  adminWrites?: boolean;
  filters?: (filters: ReturnType<typeof useFilters>) => ReactNode;
  rowLink?: (row: Row) => ReactNode;
}

/** List, search, add, edit and delete for one table. */
export function CrudPage({ config }: { config: CrudConfig }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const filters = useFilters();
  const path = `/${config.name}`;
  const params = { q: filters.get("q"), status: filters.get("status"), page: filters.page, page_size: PAGE_SIZE };
  const { data, error, reload } = useLoad(`${path}|${JSON.stringify(params)}`, (signal) => list(path, params, signal));
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const confirm = useConfirm();
  const isAdmin = user?.role === "admin";
  const canWrite = isAdmin || !config.adminWrites;

  async function save(values: Record<string, unknown>) {
    if (editing && editing !== "new") await api(`${path}/${editing.id}`, { method: "PUT", body: values });
    else await api(path, { method: "POST", body: values });
    reload();
  }

  return (
    <>
      <PageHeader title={t(`${config.name}.title`)}
        actions={canWrite && <button type="button" className="btn-primary" onClick={() => setEditing("new")}><MaterialIcon name="add" />{t(`${config.name}.add`)}</button>} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBox value={params.q} onSearch={(q) => filters.set("q", q)} />
        {config.filters?.(filters)}
      </div>
      <DataTable columns={config.columns(t)} rows={data?.items} error={error} rowKey={(row) => row.id}
        actions={canWrite || config.rowLink ? (row) => (<>
          {config.rowLink?.(row)}
          {canWrite && <IconButton icon="edit" label={t("common.edit")} onClick={() => setEditing(row)} />}
          {isAdmin && <IconButton icon="delete" label={t("common.delete")} onClick={() => confirm.ask({
            title: t("common.deleteTitle", { name: config.label(row) }),
            description: t("common.deleteBody"),
            run: async () => { await api(`${path}/${row.id}`, { method: "DELETE" }); reload(); }
          })} />}
        </>) : undefined} />
      <Pagination page={filters.page} total={data?.total} onPage={(p) => filters.set("page", p)} />
      {editing !== null && (
        <FormModal title={t(editing === "new" ? `${config.name}.add` : `${config.name}.edit`)}
          fields={config.fields(editing !== "new")} initial={editing === "new" ? {} : editing}
          onSubmit={save} onClose={() => setEditing(null)} />
      )}
      {confirm.dialog}
    </>
  );
}
