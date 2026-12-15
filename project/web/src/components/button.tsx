import type { ReactNode } from "react";

interface ButtonProps {
  children: ReactNode;
  type?: "button" | "submit";
  variant?: "primary" | "secondary";
  isBusy?: boolean;
  onClick?: () => void;
}

export function Button({
  children,
  type = "button",
  variant = "primary",
  isBusy = false,
  onClick,
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`button button--${variant}`}
      disabled={isBusy}
      aria-busy={isBusy}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
