import i18n from "i18next";
import { Link } from "react-router-dom";

import { options } from "../api/client";
import type { FormField } from "../components/FormModal";
import { MaterialIcon } from "../components/Icon";
import { StatusTag } from "../components/Page";
import { formatDate } from "../format";
import type { DeviceStatus } from "../types";
import type { CrudConfig } from "./CrudPage";

export const DEVICE_STATUSES: DeviceStatus[] = ["available", "assigned", "maintenance", "out_of_service", "retired"];

export const companies: CrudConfig = {
  name: "companies",
  label: (r) => r.name,
  columns: (t) => [
    { header: t("fields.name"), cell: (r) => r.name },
    { header: t("fields.city"), cell: (r) => r.city ?? "—" },
    { header: t("fields.phone"), cell: (r) => r.phone ?? "—" },
    { header: t("fields.email"), cell: (r) => r.email ?? "—" },
    { header: t("companies.people"), cell: (r) => r.person_count, numeric: true }
  ],
  fields: () => [
    { name: "name", required: true }, { name: "city" }, { name: "phone" }, { name: "email", type: "email" },
    { name: "address", type: "textarea" }
  ]
};

export const people: CrudConfig = {
  name: "people",
  label: (r) => r.full_name,
  columns: (t) => [
    { header: t("fields.full_name"), cell: (r) => r.full_name },
    { header: t("fields.company_id"), cell: (r) => r.company_name },
    { header: t("fields.title"), cell: (r) => r.title ?? "—" },
    { header: t("fields.phone"), cell: (r) => r.phone ?? "—" },
    { header: t("fields.email"), cell: (r) => r.email ?? "—" }
  ],
  fields: () => [
    { name: "full_name", required: true },
    { name: "company_id", type: "select", required: true, options: () => options("/companies", (r) => r.name) },
    { name: "title" }, { name: "phone" }, { name: "email", type: "email" }
  ]
};

export const categories: CrudConfig = {
  name: "categories",
  adminWrites: true,
  label: (r) => r.name,
  columns: (t) => [
    { header: t("fields.name"), cell: (r) => r.name },
    { header: t("fields.calibration_interval_months"), cell: (r) => r.calibration_interval_months, numeric: true },
    { header: t("categories.devices"), cell: (r) => r.device_count, numeric: true }
  ],
  fields: () => [{ name: "name", required: true }, { name: "calibration_interval_months", type: "number", required: true }]
};

export const deviceFields = (): FormField[] => [
  { name: "serial_no", required: true }, { name: "name", required: true },
  { name: "category_id", type: "select", required: true, options: () => options("/categories", (r) => r.name) },
  { name: "manufacturer" }, { name: "model" }, { name: "location" },
  { name: "purchase_date", type: "date" }, { name: "warranty_end", type: "date" },
  { name: "calibration_interval_months", type: "number" }, { name: "notes", type: "textarea" }
];

export const devices: CrudConfig = {
  name: "devices",
  label: (r) => `${r.serial_no} ${r.name}`,
  columns: (t) => [
    { header: t("fields.serial_no"), cell: (r) => <Link className="link num" to={`/devices/${r.id}`}>{r.serial_no}</Link> },
    { header: t("fields.name"), cell: (r) => r.name },
    { header: t("fields.category_id"), cell: (r) => r.category_name },
    { header: t("fields.manufacturer"), cell: (r) => [r.manufacturer, r.model].filter(Boolean).join(" ") || "—" },
    { header: t("fields.status"), cell: (r) => <StatusTag status={r.status} /> },
    { header: t("fields.next_calibration_due"), cell: (r) => formatDate(r.next_calibration_due) }
  ],
  fields: deviceFields,
  filters: (filters) => (
    <select className="field w-auto" aria-label={i18n.t("fields.status")} value={filters.get("status")} onChange={(e) => filters.set("status", e.target.value)}>
      <option value="">{i18n.t("devices.allStatuses")}</option>
      {DEVICE_STATUSES.map((s) => <option key={s} value={s}>{i18n.t(`status.${s}`)}</option>)}
    </select>
  ),
  rowLink: (r) => <Link className="btn-icon" to={`/devices/${r.id}`} aria-label={i18n.t("common.details")} title={i18n.t("common.details")}><MaterialIcon name="visibility" /></Link>
};

const ROLES = ["technician", "admin"];

export const users: CrudConfig = {
  name: "users",
  label: (r) => r.full_name,
  columns: (t) => [
    { header: t("fields.full_name"), cell: (r) => r.full_name },
    { header: t("fields.email"), cell: (r) => r.email },
    { header: t("fields.role"), cell: (r) => t(`roles.${r.role}`) },
    { header: t("fields.is_active"), cell: (r) => t(r.is_active ? "common.yes" : "common.no") }
  ],
  fields: (editing) => [
    { name: "full_name", required: true }, { name: "email", type: "email", required: true },
    { name: "role", type: "select", required: true, options: ROLES.map((r) => ({ value: r, label: i18n.t(`roles.${r}`) })) },
    { name: "password", type: "password", required: !editing },
    ...(editing ? [{ name: "is_active", type: "checkbox" } as FormField] : [])
  ]
};
