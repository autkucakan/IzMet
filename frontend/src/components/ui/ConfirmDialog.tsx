import { useTranslation } from "react-i18next";

import { LoadingButton } from "./LoadingButton";
import { PortalModal } from "./PortalModal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "primary" | "danger";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  cancelText,
  variant = "primary",
  loading = false,
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <PortalModal
      open={open}
      onClose={!loading ? onCancel : undefined}
      closeOnBackdrop={!loading}
      variant="centered"
      zIndex={10010}
    >
      <div className="w-full max-w-md rounded-float bg-paper p-5 shadow-float sm:p-6" aria-label={title}>
        <h2 className={`text-section ${variant === "danger" ? "text-out" : "text-ink"}`}>{title}</h2>
        {description && <p className="mt-2 break-words text-body text-ink-2">{description}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={loading}>
            {cancelText ?? t("common.cancel")}
          </button>
          <LoadingButton variant={variant === "danger" ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
            {confirmText ?? t("common.confirm")}
          </LoadingButton>
        </div>
      </div>
    </PortalModal>
  );
}
