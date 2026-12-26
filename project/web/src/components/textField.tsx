import { useId } from "react";

interface TextFieldProps {
  label: string;
  name: string;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  isRequired?: boolean;
  minLength?: number;
  maxLength?: number;
  error?: string;
}

export function TextField({
  label,
  name,
  type = "text",
  autoComplete,
  isRequired = false,
  minLength,
  maxLength,
  error,
}: TextFieldProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const hasError = error !== undefined;

  return (
    <div className="text-field">
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={isRequired}
        minLength={minLength}
        maxLength={maxLength}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
      />
      {hasError && (
        <p id={errorId} className="text-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
