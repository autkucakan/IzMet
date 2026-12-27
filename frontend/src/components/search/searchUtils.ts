/** Pure helpers of the global search (GlobalSearch.tsx). No React, no network: unit-tested in searchUtils.test.ts. */

export type SearchKind = "page" | "company" | "person" | "device";

export interface SearchHit {
  kind: SearchKind;
  /** Stable key inside the result list. */
  key: string;
  to: string;
  title: string;
  meta?: string | null;
  icon?: string;
}

const TR_MAP: Record<string, string> = { ı: "i", İ: "i", I: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ö: "o", Ö: "o", ç: "c", Ç: "c", â: "a", î: "i", û: "u" };

/** Case- and Turkish-letter-insensitive form: "Işık Çelik" and "isik celik" compare equal. Length-preserving. */
export function fold(text: string | null | undefined): string {
  return Array.from(text ?? "", (ch) => TR_MAP[ch] ?? ch.toLowerCase()).join("");
}

/** Pages whose label contains the query (folded). */
export function matchPages(query: string, pages: { to: string; label: string; icon: string }[], limit = 4): SearchHit[] {
  const q = fold(query.trim());
  if (!q) return [];
  return pages
    .filter((p) => fold(p.label).includes(q))
    .sort((a, b) => Number(!fold(b.label).startsWith(q)) - Number(!fold(a.label).startsWith(q)) || a.label.localeCompare(b.label, "tr"))
    .slice(0, limit)
    .map((p) => ({ kind: "page", key: `page:${p.to}`, to: p.to, title: p.label, icon: p.icon }));
}

/** Splits text into [before, match, after] around the first folded match, for highlighting. */
export function highlight(text: string, query: string): [string, string, string] {
  const q = fold(query.trim());
  const at = q ? fold(text).indexOf(q) : -1;
  if (at < 0) return [text, "", ""];
  return [text.slice(0, at), text.slice(at, at + q.length), text.slice(at + q.length)];
}

const RECENT_KEY = "izmet.search.recent";
const RECENT_MAX = 5;

/** Last opened results (this browser only; a convenience, may be empty). */
export function readRecent(): SearchHit[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((h) => h && typeof h.to === "string" && typeof h.title === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

export function rememberRecent(hit: SearchHit): void {
  try {
    const next = [hit, ...readRecent().filter((h) => h.to !== hit.to)].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* private window / blocked storage: search still works */
  }
}
