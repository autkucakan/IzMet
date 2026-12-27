import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { MaterialIcon } from "../Icon";

export type ToastType = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastApi {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastApi | undefined>(undefined);

// Errors stay until dismissed: the user may need to read or copy them.
const AUTO_DISMISS: Record<ToastType, number | null> = { success: 4000, info: 4000, warning: 8000, error: null };

// A coloured left edge carries the type; the body stays white and readable.
const edge: Record<ToastType, string> = {
  success: "border-l-within",
  error: "border-l-out",
  warning: "border-l-borderline",
  info: "border-l-blue"
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const remove = useCallback((id: number) => setToasts((cur) => cur.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = ++idRef.current;
      setToasts((cur) => [...cur, { id, type, title, description }].slice(-4));
      const timeout = AUTO_DISMISS[type];
      if (timeout) window.setTimeout(() => remove(id), timeout);
    },
    [remove]
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (a, b) => push("success", a, b),
      error: (a, b) => push("error", a, b),
      warning: (a, b) => push("warning", a, b),
      info: (a, b) => push("info", a, b)
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="region"
        aria-label={t("common.notifications")}
        className="pointer-events-none fixed inset-x-3 bottom-20 z-[10050] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[360px] lg:bottom-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.type === "error" || toast.type === "warning" ? "alert" : "status"}
            className={`pointer-events-auto flex items-start gap-3 rounded-float border-l-4 bg-paper py-3 pl-3.5 pr-2 shadow-float ${edge[toast.type]}`}
            style={{ animation: "toast-enter 180ms ease-out both" }}
          >
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium text-ink">{toast.title}</p>
              {toast.description && <p className="mt-0.5 break-words text-meta text-ink-2">{toast.description}</p>}
            </div>
            <button
              type="button"
              className="btn-icon -my-1 shrink-0"
              aria-label={t("common.dismiss")}
              onClick={() => remove(toast.id)}
            >
              <MaterialIcon name="close" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
