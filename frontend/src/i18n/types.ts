export const supportedLocales = ["tr", "en"] as const;

export type Locale = (typeof supportedLocales)[number];

export function normalizeLocale(value: string | undefined | null): Locale {
  return value?.toLowerCase().split("-")[0] === "en" ? "en" : "tr";
}
