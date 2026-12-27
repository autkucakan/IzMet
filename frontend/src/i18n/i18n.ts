import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

import en from "./en.json";
import tr from "./tr.json";
import { normalizeLocale, supportedLocales } from "./types";

const STORAGE_KEY = "izmet-locale";

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      tr: { translation: tr },
      en: { translation: en }
    },
    supportedLngs: [...supportedLocales],
    fallbackLng: "tr",
    load: "languageOnly",
    interpolation: { escapeValue: false },
    detection: {
      // Turkish by default; English only when the user picks it (remembered per browser).
      order: ["localStorage"],
      lookupLocalStorage: STORAGE_KEY,
      caches: ["localStorage"]
    },
    react: { useSuspense: false }
  });

function updateDocumentLocale(locale: string) {
  document.documentElement.lang = normalizeLocale(locale);
}

i18n.on("languageChanged", updateDocumentLocale);
if (typeof document !== "undefined") updateDocumentLocale(i18n.language);

export function setLocale(locale: string) {
  return i18n.changeLanguage(normalizeLocale(locale));
}

export default i18n;
