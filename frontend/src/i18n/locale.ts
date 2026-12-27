import i18n from "./i18n";
import { normalizeLocale, type Locale } from "./types";

export const localeMap: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-GB"
};

export function getIntlLocale(locale = normalizeLocale(i18n.language)): string {
  return localeMap[locale];
}
