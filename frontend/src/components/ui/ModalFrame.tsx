import type { FormEvent, ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { MaterialIcon } from "../Icon";
import { PortalModal } from "./PortalModal";

/**
 * Shared modal chrome: title row, scrolling body, footer pinned to the bottom.
 * Width follows content (`size`), not a one-size-fits-all box.
 */
export function ModalFrame({
  open,
  onClose,
  busy = false,
  title,
  subtitle,
  size = "md",
  onSubmit,
  footer,
  children,
  zIndex
}: {
  open: boolean;
  onClose: () => void;
  busy?: boolean;
  title: string;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  onSubmit?: (e: FormEvent) => void;
  footer?: ReactNode;
  children: ReactNode;
  zIndex?: number;
}) {
  const { t } = useTranslation();
  const width = size === "sm" ? "sm:max-w-md" : size === "lg" ? "sm:max-w-3xl" : "sm:max-w-xl";
  const Body = onSubmit ? "form" : "div";

  return (
    <PortalModal open={open} onClose={!busy ? onClose : undefined} closeOnBackdrop={!busy} zIndex={zIndex} label={title}>
      <Body
        {...(onSubmit ? { onSubmit: (event: FormEvent) => { event.stopPropagation(); onSubmit(event); }, noValidate: true } : {})}
        className={`flex max-h-[92dvh] w-full flex-col bg-paper shadow-float ${width} rounded-t-float sm:rounded-float`}
        aria-label={title}
      >
        <header className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-section text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 break-words text-meta text-ink-3">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="btn-icon -mr-2 -mt-1 shrink-0" aria-label={t("common.close")}>
            <MaterialIcon name="close" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <footer className="flex items-center justify-end gap-2 border-t border-rule px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            {footer}
          </footer>
        )}
      </Body>
    </PortalModal>
  );
}

/** Section heading inside a form: a label-sized line, not an uppercase eyebrow. */
export function FormSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-rule pt-4 first:border-t-0 first:pt-0">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-label font-medium text-ink">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 border-l-2 border-out pl-3 text-body text-out">
      {message}
    </p>
  );
}
