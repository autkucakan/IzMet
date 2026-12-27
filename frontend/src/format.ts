import type { TFunction } from "i18next";

import { ApiError } from "./api/client";
import { getIntlLocale } from "./i18n/locale";

export function formatDate(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  // Saatsiz tarih yerel gün olarak okunur; UTC'ye çevrilip bir gün kaymaz.
  return new Intl.DateTimeFormat(getIntlLocale(), { dateStyle: "medium" }).format(new Date(value.length === 10 ? `${value}T00:00:00` : value));
}

export function formatDateTime(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  return new Intl.DateTimeFormat(getIntlLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function errorText(t: TFunction, error: unknown) {
  if (!(error instanceof ApiError)) return t("errors.generic");
  const message = t(`errors.codes.${error.code}`, { defaultValue: t("errors.generic") });
  return error.field ? `${t(`fields.${error.field}`, { defaultValue: error.field })}: ${message}` : message;
}
