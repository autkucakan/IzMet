import { useState } from "react";
import { useTranslation } from "react-i18next";

import { errorText } from "../format";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { useToast } from "./ui/ToastProvider";

/** `ask` opens a confirmation; a refused action (for example a record still in use) is reported as a toast. */
export function useConfirm() {
  const { t } = useTranslation();
  const toast = useToast();
  const [pending, setPending] = useState<{ title: string; description?: string; run: () => Promise<unknown> } | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    try {
      await pending.run();
    } catch (e) {
      toast.error(errorText(t, e));
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  const dialog = (
    <ConfirmDialog open={pending !== null} variant="danger" loading={busy} title={pending?.title ?? ""}
      description={pending?.description} onConfirm={() => void confirm()} onCancel={() => setPending(null)} />
  );
  return { ask: setPending, dialog };
}
