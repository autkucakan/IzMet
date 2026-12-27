import { useTranslation } from "react-i18next";

import { setLocale } from "../i18n/i18n";
import { normalizeLocale, supportedLocales } from "../i18n/types";

/** Two-letter toggle. `tone="dark"` for the navy sidebar. */
export function LanguageSwitcher({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { i18n, t } = useTranslation();
  const current = normalizeLocale(i18n.language);
  const base = "h-8 min-w-9 rounded-ctl px-2 text-label transition-colors duration-fast";
  const active = tone === "dark" ? "bg-white text-navy" : "bg-navy text-white";
  const idle = tone === "dark" ? "text-white/75 hover:text-white" : "text-ink-2 hover:bg-ground hover:text-ink";

  return (
    <div role="group" aria-label={t("common.language")} className="inline-flex gap-1">
      {supportedLocales.map((locale) => (
        <button
          key={locale}
          type="button"
          aria-pressed={current === locale}
          onClick={() => void setLocale(locale)}
          className={`${base} ${current === locale ? active : idle}`}
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
