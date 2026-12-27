import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { MaterialIcon } from "../Icon";
import { PortalModal } from "../ui/PortalModal";
import { highlight, matchPages, readRecent, rememberRecent, type SearchHit } from "./searchUtils";
import { MIN_QUERY, SOURCE_ORDER, useGlobalSearch } from "./useGlobalSearch";

export interface SearchPage { to: string; label: string; icon: string }

const KIND_ICON: Record<string, string> = { company: "domain", person: "person", device: "precision_manufacturing" };

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Sidebar capsule (desktop) or top-bar icon (mobile) that opens the global search. */
export function GlobalSearchTrigger({ variant, onOpen }: { variant: "desktop" | "mobile"; onOpen: () => void }) {
  const { t } = useTranslation();
  if (variant === "mobile") {
    return <button type="button" className="btn-icon" aria-label={t("search.open")} title={t("search.open")} aria-haspopup="dialog" onClick={onOpen}><MaterialIcon name="search" /></button>;
  }
  return (
    <button type="button" className="glass-trigger" aria-haspopup="dialog" aria-label={t("search.open")} onClick={onOpen}>
      <MaterialIcon name="search" className="glass-trigger-icon" />
      <span className="min-w-0 flex-1 truncate text-left">{t("search.trigger")}</span>
      <kbd className="glass-trigger-kbd" aria-hidden="true">{isMac() ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}

/** The glass search panel: pages and records. */
export function GlobalSearchPanel({ open, onClose, pages }: { open: boolean; onClose: () => void; pages: SearchPage[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<SearchHit[]>([]);
  const results = useGlobalSearch(open ? query : "");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (open) { setQuery(""); setActive(0); setRecent(readRecent()); } }, [open]);
  useEffect(() => setActive(0), [query]);

  const q = query.trim();
  const searching = q.length >= MIN_QUERY;
  const groups = useMemo(() => {
    const out: { id: string; label: string; hits: SearchHit[]; status?: "loading" | "error" }[] = [];
    if (!q) {
      if (recent.length) out.push({ id: "recent", label: t("search.recent"), hits: recent });
      out.push({ id: "quick", label: t("search.quickPages"), hits: pages.slice(0, 4).map((p) => ({ kind: "page", key: `page:${p.to}`, to: p.to, title: p.label, icon: p.icon })) });
      return out;
    }
    const pageHits = matchPages(q, pages);
    if (pageHits.length) out.push({ id: "page", label: t("search.kind_page"), hits: pageHits });
    if (searching) {
      for (const source of SOURCE_ORDER) {
        const state = results[source];
        if (!state) continue;
        if (state.status === "ok" && !state.hits.length) continue;
        out.push({ id: source, label: t(`search.kind_${source}`), hits: state.hits, status: state.status === "ok" ? undefined : state.status });
      }
    }
    return out;
  }, [q, searching, results, pages, recent, t]);

  const flat = groups.flatMap((g) => g.hits);
  const loading = searching && SOURCE_ORDER.some((s) => results[s]?.status === "loading");
  const found = groups.some((g) => g.hits.length);

  const go = (hit: SearchHit) => { rememberRecent(hit); onClose(); navigate(hit.to); };

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  let index = -1;
  return (
    <PortalModal open={open} onClose={onClose} variant="glass" label={t("search.open")} zIndex={10050}>
      <div className="glass-panel">
        <div className="glass-panel-head">
          <MaterialIcon name="search" className="glass-panel-icon" />
          <input
            className="glass-panel-input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={flat.length ? `${listId}-${active}` : undefined}
            aria-label={t("search.open")}
            placeholder={t("search.placeholder")}
            value={query}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (flat.length ? (i + 1) % flat.length : 0)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (flat.length ? (i - 1 + flat.length) % flat.length : 0)); }
              else if (e.key === "Enter" && flat[active]) { e.preventDefault(); go(flat[active]); }
            }}
          />
          {query && <button type="button" className="glass-panel-clear" aria-label={t("common.clearSearch")} onClick={() => setQuery("")}><MaterialIcon name="close" /></button>}
          <button type="button" className="glass-panel-cancel" onClick={onClose}>{t("common.cancel")}</button>
        </div>

        <div ref={listRef} id={listId} role="listbox" aria-label={t("search.results")} aria-busy={loading || undefined} className="glass-panel-body">
          {q && !searching && !groups.length && <p className="px-4 py-6 text-meta text-ink-3">{t("search.minChars", { n: MIN_QUERY })}</p>}
          {searching && !loading && !found && <p className="px-4 pb-1 pt-4 text-body text-ink-2">{t("search.noResults", { q })}</p>}
          {groups.map((group) => (<div key={group.id}>
            <div role="group" aria-label={group.label} className="pb-1">
              <p className="px-4 pb-1 pt-3 text-label text-ink-3">{group.label}</p>
              {group.status === "loading" && <div aria-hidden="true" className="space-y-1 px-4 py-1">{[0, 1].map((n) => <div key={n} className="skeleton h-9" />)}</div>}
              {group.status === "error" && <p className="px-4 py-2 text-meta text-out">{t("search.failed")}</p>}
              {group.hits.map((hit) => {
                index += 1;
                const i = index;
                const [before, match, after] = highlight(hit.title, q);
                return (
                  <div
                    key={`${group.id}:${hit.key}`}
                    id={`${listId}-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === active}
                    className="glass-option"
                    onMouseMove={() => { if (i !== active) setActive(i); }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(hit)}
                  >
                    <MaterialIcon name={hit.icon || KIND_ICON[hit.kind] || "arrow_forward"} className="glass-option-icon" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ink">{before}{match && <mark className="glass-mark">{match}</mark>}{after}</span>
                      {hit.meta && <span className="num block truncate text-meta text-ink-3">{hit.meta}</span>}
                    </span>
                    {i === active && <MaterialIcon name="keyboard_return" className="glass-option-enter" />}
                  </div>
                );
              })}
            </div>
          </div>))}
        </div>

        <p className="glass-panel-foot" aria-hidden="true">{t("search.keys")}</p>
      </div>
    </PortalModal>
  );
}
