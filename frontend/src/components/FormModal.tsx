import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { errorText } from "../format";
import { LoadingButton } from "./ui/LoadingButton";
import { FormError, ModalFrame } from "./ui/ModalFrame";
import { useToast } from "./ui/ToastProvider";

export type Values = Record<string, string | boolean>;
export interface Option { value: string; label: string }
export interface FormField {
  name: string;
  type?: "text" | "email" | "date" | "number" | "password" | "textarea" | "checkbox" | "select";
  required?: boolean;
  /** A list, or a loader that runs when the form opens. */
  options?: Option[] | (() => Promise<Option[]>);
  visible?: (values: Values) => boolean;
}

/** One form dialog for every create, edit and operation. Field labels come from `fields.<name>`. */
export function FormModal({ title, fields, initial = {}, onSubmit, onClose }: {
  title: string;
  fields: FormField[];
  initial?: Record<string, unknown>;
  onSubmit: (values: Values) => Promise<unknown>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.type === "checkbox" ? Boolean(initial[f.name] ?? true) : String(initial[f.name] ?? "")])));
  const [loaded, setLoaded] = useState<Record<string, Option[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    for (const field of fields) {
      if (typeof field.options !== "function") continue;
      field.options().then(
        (items) => { if (alive) setLoaded((current) => ({ ...current, [field.name]: items })); },
        (e) => { if (alive) setError(errorText(t, e)); });
    }
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = fields.filter((f) => !f.visible || f.visible(values));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const missing = shown.find((f) => f.required && !String(values[f.name]).trim());
    if (missing) { setError(`${t(`fields.${missing.name}`)}: ${t("errors.codes.required")}`); return; }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(Object.fromEntries(shown.map((f) => [f.name, values[f.name]])));
      toast.success(t("common.saved"));
      onClose();
    } catch (e) {
      setError(errorText(t, e));
      setBusy(false);
    }
  }

  return (
    <ModalFrame open title={title} onClose={onClose} busy={busy} onSubmit={submit}
      footer={<>
        <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>{t("common.cancel")}</button>
        <LoadingButton type="submit" loading={busy}>{t("common.save")}</LoadingButton>
      </>}>
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        {shown.map((field) => {
          const id = `field-${field.name}`;
          const value = values[field.name];
          const set = (next: string | boolean) => setValues((current) => ({ ...current, [field.name]: next }));
          const options = Array.isArray(field.options) ? field.options : loaded[field.name] ?? [];
          if (field.type === "checkbox")
            return (
              <label key={field.name} className="flex items-center gap-2 sm:col-span-2">
                <input type="checkbox" checked={Boolean(value)} onChange={(e) => set(e.target.checked)} />
                {t(`fields.${field.name}`)}
              </label>
            );
          return (
            <div key={field.name} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
              <label htmlFor={id} className="field-label">{t(`fields.${field.name}`)}{field.required ? " *" : ""}</label>
              {field.type === "select" ? (
                <select id={id} className="field" value={String(value)} onChange={(e) => set(e.target.value)}>
                  <option value="">{t("common.choose")}</option>
                  {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : field.type === "textarea" ? (
                <textarea id={id} className="field" rows={3} value={String(value)} onChange={(e) => set(e.target.value)} />
              ) : (
                <input id={id} className="field" type={field.type ?? "text"} autoComplete={field.type !== "password" ? "off" : field.name === "current_password" ? "current-password" : "new-password"}
                  value={String(value)} onChange={(e) => set(e.target.value)} />
              )}
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
}
