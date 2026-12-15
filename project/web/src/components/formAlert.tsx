import type { ReactNode } from "react";

interface FormAlertProps {
  tone: "error" | "success";
  children: ReactNode;
}

export function FormAlert({ tone, children }: FormAlertProps) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`form-alert form-alert--${tone}`}
    >
      {children}
    </p>
  );
}
