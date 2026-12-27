import { useEffect, useState } from "react";

import { list } from "../../api/client";
import type { SearchHit, SearchKind } from "./searchUtils";

export type SourceKind = Exclude<SearchKind, "page">;
export interface SourceState { status: "loading" | "ok" | "error"; hits: SearchHit[] }
export type SearchSources = Partial<Record<SourceKind, SourceState>>;

export const SOURCE_ORDER: SourceKind[] = ["device", "company", "person"];
export const MIN_QUERY = 2;
const DEBOUNCE_MS = 250;

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ") || null;
const find = async (path: string, q: string, signal: AbortSignal) => (await list(path, { q, page_size: 5 }, signal)).items;

const FETCHERS: Record<SourceKind, (q: string, signal: AbortSignal) => Promise<SearchHit[]>> = {
  device: async (q, signal) => (await find("/devices", q, signal)).map((d) => ({
    kind: "device", key: `device:${d.id}`, to: `/devices/${d.id}`, title: d.name, meta: join(d.serial_no, d.category_name)
  })),
  company: async (q, signal) => (await find("/companies", q, signal)).map((c) => ({
    kind: "company", key: `company:${c.id}`, to: `/companies?q=${encodeURIComponent(c.name)}`, title: c.name, meta: join(c.city)
  })),
  person: async (q, signal) => (await find("/people", q, signal)).map((p) => ({
    kind: "person", key: `person:${p.id}`, to: `/people?q=${encodeURIComponent(p.full_name)}`, title: p.full_name, meta: join(p.company_name, p.title)
  }))
};

/** Debounced search over every source; a new query aborts the previous requests, a failed source reports on its own. */
export function useGlobalSearch(query: string): SearchSources {
  const [state, setState] = useState<SearchSources>({});
  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_QUERY) { setState({}); return; }
    const controller = new AbortController();
    setState(Object.fromEntries(SOURCE_ORDER.map((s) => [s, { status: "loading", hits: [] }])));
    const report = (source: SourceKind, next: SourceState) => {
      if (!controller.signal.aborted) setState((previous) => ({ ...previous, [source]: next }));
    };
    const timer = window.setTimeout(() => {
      for (const source of SOURCE_ORDER)
        FETCHERS[source](q, controller.signal).then(
          (hits) => report(source, { status: "ok", hits }),
          () => report(source, { status: "error", hits: [] }));
    }, DEBOUNCE_MS);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);
  return state;
}
