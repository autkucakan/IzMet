import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const openModalStack: symbol[] = [];

export interface PortalModalProps {
  /** If true, the modal is rendered. */
  open: boolean;
  /** Callback fired when the backdrop or escape key is pressed. */
  onClose?: () => void;
  /** Modal content. */
  children: React.ReactNode;
  /** Controls layout variant. 'responsive' is centered on desktop and bottom sheet on mobile. */
  variant?: "centered" | "fullScreen" | "bottomSheet" | "responsive" | "glass";
  /** Optional custom class name for the inner container. */
  className?: string;
  /** Should the backdrop be clickable to close? Default true. */
  closeOnBackdrop?: boolean;
  /** Layer override for modals that intentionally sit above another modal. */
  zIndex?: number;
  /** Accessible name of the dialog (screen readers announce it on open). */
  label?: string;
}

export function PortalModal({
  open,
  onClose,
  children,
  variant = "responsive",
  className = "",
  closeOnBackdrop = true,
  zIndex = 10000,
  label,
}: PortalModalProps) {
  const modalId = useRef(Symbol("portal-modal"));
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    // Save previous overflow state
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    openModalStack.push(modalId.current);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openModalStack.at(-1) === modalId.current && onClose) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      const index = openModalStack.lastIndexOf(modalId.current);
      if (index !== -1) openModalStack.splice(index, 1);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusable = dialog.querySelector<HTMLElement>(
      "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
    );
    focusable?.focus();

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const elements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
        )
      );
      if (elements.length === 0) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener("keydown", trapFocus);
    return () => dialog.removeEventListener("keydown", trapFocus);
  }, [open]);

  if (!open) return null;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && closeOnBackdrop && onClose) {
      onClose();
    }
  };

  const isFullScreen = variant === "fullScreen";
  const isBottomSheet = variant === "bottomSheet";
  const isResponsive = variant === "responsive";
  const isGlass = variant === "glass";

  // Container alignment
  let containerClass = "fixed inset-0 flex bg-ink/40";
  if (isGlass) {
    // Global search: a blurred, lightly dimmed scrim; the panel positions itself (index.css .glass-*).
    containerClass = "glass-scrim fixed inset-0";
  } else if (isFullScreen) {
    containerClass += " items-center justify-center bg-ink/95 text-white";
  } else if (isBottomSheet) {
    containerClass += " items-end justify-center p-0";
  } else if (isResponsive) {
    // Mobile: bottom sheet, Desktop: centered with padding
    containerClass += " items-end sm:items-center justify-center p-0 sm:p-4";
  } else {
    // centered
    containerClass += " items-center justify-center p-4";
  }

  return createPortal(
    <div
      className={containerClass}
      onMouseDown={handleBackdropClick}
      style={{
        animation: isGlass ? undefined : "backdrop-enter 180ms ease-out both",
        zIndex,
      }}
      role="presentation"
    >
      <div
        ref={dialogRef}
        // Full-width wrapper that centers the panel: panels cap themselves with
        // max-w-*, so without justify-center they hug one edge on desktop.
        className={`${className} ${
          isResponsive
            ? "flex w-full justify-center max-h-[92dvh] rounded-t-float sm:rounded-float"
            : isBottomSheet
            ? "flex w-full justify-center max-h-[92dvh] rounded-t-float"
            : isFullScreen || isGlass
            ? ""
            : "flex w-full justify-center"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          animation: isGlass
            ? undefined
            : isBottomSheet || isResponsive
              ? "sheet-enter 180ms ease-out both"
              : "modal-enter 180ms ease-out both",
        }}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
