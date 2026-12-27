import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";

import { errorText } from "../format";
import type { DeviceStatus } from "../types";
import { MaterialIcon } from "./Icon";

export const PAGE_SIZE = 25;

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-title">{title}</h1>
        {description && <p className="mt-1 max-w-prose text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** Reads and writes list filters in the URL, so a filtered list can be bookmarked; any change returns to page 1. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const set = (name: string, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, value); else next.delete(name);
      if (name !== "page") next.delete("page");
      return next;
    }, { replace: true });
  return { get: (name: string) => params.get(name) ?? "", set, page: Math.max(1, Number(params.get("page")) || 1) };
}

export function SearchBox({ value, onSearch }: { value: string; onSearch: (value: string) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const submit = (event: FormEvent) => { event.preventDefault(); onSearch(text.trim()); };
  return (
    <form role="search" onSubmit={submit} className="flex w-full max-w-sm gap-2">
      <input type="search" className="field" aria-label={t("common.search")} placeholder={t("common.search")} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="btn-secondary"><MaterialIcon name="search" />{t("common.search")}</button>
    </form>
  );
}

export interface Column<T> { header: string; cell: (row: T) => ReactNode; numeric?: boolean }

export function DataTable<T>({ columns, rows, error, rowKey, actions }: {
  columns: Column<T>[];
  rows: T[] | undefined;
  error?: unknown;
  rowKey: (row: T) => string | number;
  actions?: (row: T) => ReactNode;
}) {
  const { t } = useTranslation();
  if (error) return <p role="alert" className="border-l-2 border-out pl-3 text-out">{errorText(t, error)}</p>;
  if (!rows) return <div aria-busy="true" className="space-y-2">{[0, 1, 2].map((n) => <div key={n} className="skeleton h-9" />)}</div>;
  if (rows.length === 0) return <p className="border-y border-rule py-6 text-center text-ink-3">{t("common.empty")}</p>;
  return (
    <div className="overflow-x-auto bg-paper">
      <table className="report-table">
        <thead>
          <tr>
            {columns.map((column) => <th key={column.header} className={column.numeric ? "text-right" : ""}>{column.header}</th>)}
            {actions && <th className="col-actions"><span className="sr-only">{t("common.actions")}</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => <td key={column.header} className={column.numeric ? "num text-right" : ""}>{column.cell(row)}</td>)}
              {actions && <td className="col-actions"><div className="flex justify-end gap-1">{actions(row)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, total, onPage }: { page: number; total: number | undefined; onPage: (page: string) => void }) {
  const { t } = useTranslation();
  if (total === undefined) return null;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="mt-3 flex items-center justify-between gap-3 text-meta text-ink-3">
      <span className="num">{t("common.total", { total })}</span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button type="button" className="btn-icon" aria-label={t("common.previous")} disabled={page <= 1} onClick={() => onPage(String(page - 1))}><MaterialIcon name="chevron_left" /></button>
          <span className="num">{page} / {pages}</span>
          <button type="button" className="btn-icon" aria-label={t("common.next")} disabled={page >= pages} onClick={() => onPage(String(page + 1))}><MaterialIcon name="chevron_right" /></button>
        </div>
      )}
    </div>
  );
}

export function IconButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return <button type="button" className="btn-icon" aria-label={label} title={label} onClick={onClick}><MaterialIcon name={icon} /></button>;
}

const statusTone: Record<DeviceStatus, string> = {
  available: "text-within", assigned: "text-blue", maintenance: "text-borderline-text", out_of_service: "text-out", retired: "text-ink-3"
};

export function StatusTag({ status }: { status: DeviceStatus }) {
  const { t } = useTranslation();
  return <span className={`whitespace-nowrap font-medium ${statusTone[status]}`}>{t(`status.${status}`)}</span>;
}
