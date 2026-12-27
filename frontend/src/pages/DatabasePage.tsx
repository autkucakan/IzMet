import { useState } from "react";
import { useTranslation } from "react-i18next";

import { api, query } from "../api/client";
import { DataTable, PageHeader } from "../components/Page";
import { LoadingButton } from "../components/ui/LoadingButton";
import { errorText, formatDate, formatDateTime } from "../format";
import type { Row } from "../types";
import { useLoad } from "../useLoad";

interface SavedQuery { id: string; parameter: string | null; sql: string }
interface DatabaseObject { name: string; table_name?: string; definition?: string; body: string }

/** Sorgu sütunları adıyla gösterilir; yalnız tarih değerleri seçilen dile göre biçimlenir. */
function display(value: unknown) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return formatDateTime(value);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  return String(value ?? "—");
}

function Code({ children }: { children: string }) {
  return <pre className="overflow-x-auto border border-rule bg-ground p-3 font-mono text-meta">{children}</pre>;
}

function QueryCard({ saved }: { saved: SavedQuery }) {
  const { t } = useTranslation();
  const [value, setValue] = useState(saved.parameter === "days" ? "30" : "1");
  const [run, setRun] = useState(0);
  const result = useLoad(`${saved.id}|${run}`, async (signal) =>
    run === 0 ? null : api<Row[]>(`/database/queries/${saved.id}${query({ value: saved.parameter ? value : undefined })}`, { signal }));
  const keys = Object.keys(result.data?.[0] ?? {});
  return (
    <section className="border-t border-rule py-4">
      <h3 className="text-section">{t(`database.query.${saved.id}`)}</h3>
      <div className="my-2"><Code>{saved.sql}</Code></div>
      <div className="mb-2 flex items-end gap-2">
        {saved.parameter && (
          <label className="w-40">
            <span className="field-label">{t(`database.parameter.${saved.parameter}`)}</span>
            <input className="field" type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
        )}
        <LoadingButton icon="play_arrow" loading={run > 0 && !result.data && !result.error} onClick={() => setRun(run + 1)}>{t("database.run")}</LoadingButton>
      </div>
      {run > 0 && <DataTable rows={result.data ?? undefined} error={result.error} rowKey={(r) => JSON.stringify(r)}
        columns={keys.map((key) => ({ header: key, cell: (r: Row) => display(r[key]) }))} />}
    </section>
  );
}

function HistoryGuard() {
  const { t } = useTranslation();
  const [message, setMessage] = useState("");
  async function attempt() {
    try {
      await api("/database/history-guard", { method: "POST" });
      setMessage(t("database.guardAllowed"));
    } catch (e) {
      setMessage(errorText(t, e));
    }
  }
  return (
    <section className="border-t border-rule py-4">
      <h3 className="text-section">{t("database.guardTitle")}</h3>
      <p className="my-2 max-w-prose text-ink-3">{t("database.guardText")}</p>
      <button type="button" className="btn-secondary" onClick={() => void attempt()}>{t("database.guardRun")}</button>
      {message && <p role="status" className="mt-2 border-l-2 border-out pl-3 text-out">{message}</p>}
    </section>
  );
}

function Objects({ title, items }: { title: string; items: DatabaseObject[] }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-section">{title}</h2>
      {items.map((item) => (
        <details key={item.name} className="border-t border-rule py-2">
          <summary className="cursor-pointer font-mono">{item.name}{item.table_name ? ` — ${item.table_name}` : ""}</summary>
          <div className="mt-2 space-y-2">{item.definition && <Code>{item.definition}</Code>}<Code>{item.body}</Code></div>
        </details>
      ))}
    </section>
  );
}

/** The evaluated queries, triggers and stored procedures, read from the running database. */
export function DatabasePage() {
  const { t } = useTranslation();
  const queries = useLoad("queries", (signal) => api<SavedQuery[]>("/database/queries", { signal }));
  const objects = useLoad("objects", (signal) => api<{ triggers: DatabaseObject[]; procedures: DatabaseObject[] }>("/database/objects", { signal }));
  return (
    <>
      <PageHeader title={t("database.title")} description={t("database.description")} />
      <h2 className="mb-2 text-section">{t("database.queries")}</h2>
      {queries.data?.map((q) => <QueryCard key={q.id} saved={q} />)}
      <HistoryGuard />
      {objects.data && <>
        <Objects title={t("database.triggers")} items={objects.data.triggers} />
        <Objects title={t("database.procedures")} items={objects.data.procedures} />
      </>}
    </>
  );
}
