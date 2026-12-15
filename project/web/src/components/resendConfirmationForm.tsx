import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ApiResult } from "../api/apiResult";
import { readField, useFormSubmit } from "../hooks/useFormSubmit";
import { errorMessageKey } from "../i18n/errorMessage";
import { Button } from "./button";
import { FormAlert } from "./formAlert";
import { TextField } from "./textField";

interface ResendConfirmationFormProps {
  onResend: (email: string) => Promise<ApiResult<null>>;
}

export function ResendConfirmationForm({
  onResend,
}: ResendConfirmationFormProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [isSent, setIsSent] = useState(false);
  const { isSubmitting, failure, handleSubmit } = useFormSubmit(
    (form) => onResend(readField(form, "email")),
    () => {
      setIsSent(true);
    },
  );

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{t("auth.resend.title")}</h2>
      <form onSubmit={handleSubmit}>
        <TextField
          label={t("auth.resend.email")}
          name="email"
          type="email"
          autoComplete="email"
          isRequired
        />
        <Button type="submit" variant="secondary" isBusy={isSubmitting}>
          {t("auth.resend.submit")}
        </Button>
      </form>
      {isSent && (
        <FormAlert tone="success">{t("auth.resend.success")}</FormAlert>
      )}
      {failure !== null && (
        <FormAlert tone="error">{t(errorMessageKey(failure.code))}</FormAlert>
      )}
    </section>
  );
}
