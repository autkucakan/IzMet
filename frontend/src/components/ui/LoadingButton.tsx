import type { ButtonHTMLAttributes, ReactNode } from "react";

import { MaterialIcon } from "../Icon";
import { Spinner } from "./Spinner";

type LoadingButtonVariant = "primary" | "secondary" | "danger";

interface LoadingButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  loading?: boolean;
  loadingText?: string;
  variant?: LoadingButtonVariant;
  icon?: string;
  className?: string;
  children: ReactNode;
}

const variantClass: Record<LoadingButtonVariant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger"
};

/** Keeps its label while busy (no text swap = no layout jump) and blocks double submit. */
export function LoadingButton({
  loading = false,
  loadingText,
  variant = "primary",
  icon,
  disabled,
  children,
  className = "",
  type = "button",
  ...rest
}: LoadingButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`${variantClass[variant]} ${className}`}
    >
      {loading ? <Spinner /> : icon ? <MaterialIcon name={icon} /> : null}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  );
}
