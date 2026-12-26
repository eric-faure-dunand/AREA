import { type SubmitEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { ApiFailure } from "../api/apiResult";
import { register } from "../api/auth";
import { Button } from "../components/button";
import { FormAlert } from "../components/formAlert";
import { TextField } from "../components/textField";
import { readField, useFormSubmit } from "../hooks/useFormSubmit";
import { usePageTitle } from "../hooks/usePageTitle";
import { errorMessageKey, fieldErrorKey } from "../i18n/errorMessage";
import { isLanguage, type Language } from "../i18n/i18n";

const FALLBACK_LOCALE: Language = "en";
const USERNAME_LENGTH = { min: 3, max: 32 };
const PASSWORD_LENGTH = { min: 12 };

interface RegisterFormProps {
  isSubmitting: boolean;
  failure: ApiFailure | null;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

function RegisterFields({ failure }: Pick<RegisterFormProps, "failure">) {
  const { t } = useTranslation();
  const fieldError = (field: string) => {
    const key = fieldErrorKey(failure?.details ?? [], field);
    return key === undefined ? undefined : t(key);
  };

  return (
    <>
      <TextField
        label={t("auth.register.email")}
        name="email"
        type="email"
        autoComplete="email"
        isRequired
        error={fieldError("email")}
      />
      <TextField
        label={t("auth.register.username", USERNAME_LENGTH)}
        name="username"
        autoComplete="username"
        isRequired
        minLength={USERNAME_LENGTH.min}
        maxLength={USERNAME_LENGTH.max}
        error={fieldError("username")}
      />
      <TextField
        label={t("auth.register.password", PASSWORD_LENGTH)}
        name="password"
        type="password"
        autoComplete="new-password"
        isRequired
        minLength={PASSWORD_LENGTH.min}
        error={fieldError("password")}
      />
    </>
  );
}

function RegisterForm({ isSubmitting, failure, onSubmit }: RegisterFormProps) {
  const { t } = useTranslation();

  return (
    <form onSubmit={onSubmit}>
      <RegisterFields failure={failure} />
      {failure !== null && (
        <FormAlert tone="error">{t(errorMessageKey(failure.code))}</FormAlert>
      )}
      <Button type="submit" isBusy={isSubmitting}>
        {t("auth.register.submit")}
      </Button>
    </form>
  );
}

function useRegister(onRegistered: () => void) {
  const { i18n } = useTranslation();
  const locale = isLanguage(i18n.language) ? i18n.language : FALLBACK_LOCALE;

  return useFormSubmit(
    (form) =>
      register({
        email: readField(form, "email"),
        username: readField(form, "username"),
        password: readField(form, "password"),
        locale,
      }),
    onRegistered,
  );
}

export function RegisterPage() {
  const { t } = useTranslation();
  const titleId = useId();
  usePageTitle(t("auth.register.title"));
  const [isRegistered, setIsRegistered] = useState(false);
  const { isSubmitting, failure, handleSubmit } = useRegister(() => {
    setIsRegistered(true);
  });

  return (
    <section aria-labelledby={titleId}>
      <h1 id={titleId}>{t("auth.register.title")}</h1>
      <RegisterForm
        isSubmitting={isSubmitting}
        failure={failure}
        onSubmit={handleSubmit}
      />
      {isRegistered && (
        <FormAlert tone="success">{t("auth.register.success")}</FormAlert>
      )}
      <p>
        <Link to="/login">{t("auth.register.hasAccount")}</Link>
      </p>
    </section>
  );
}
