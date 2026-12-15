import { type SubmitEvent, useId } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import type { ApiFailure } from "../api/apiResult";
import { login, oidcStartUrl, resendConfirmation } from "../api/auth";
import { Button } from "../components/button";
import { FormAlert } from "../components/formAlert";
import { ProviderLinks } from "../components/providerLinks";
import { ResendConfirmationForm } from "../components/resendConfirmationForm";
import { TextField } from "../components/textField";
import { readField, useFormSubmit } from "../hooks/useFormSubmit";
import { usePageTitle } from "../hooks/usePageTitle";
import { useProviders } from "../hooks/useProviders";
import { useSession } from "../hooks/useSession";
import { errorMessageKey } from "../i18n/errorMessage";

const ACCOUNT_NOT_CONFIRMED = "ACCOUNT_NOT_CONFIRMED";
const HOME_PATH = "/";

interface LoginFormProps {
  isSubmitting: boolean;
  failure: ApiFailure | null;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

function LoginForm({ isSubmitting, failure, onSubmit }: LoginFormProps) {
  const { t } = useTranslation();

  return (
    <form onSubmit={onSubmit}>
      <TextField
        label={t("auth.login.identifier")}
        name="identifier"
        autoComplete="username"
        isRequired
      />
      <TextField
        label={t("auth.login.password")}
        name="password"
        type="password"
        autoComplete="current-password"
        isRequired
      />
      {failure !== null && (
        <FormAlert tone="error">{t(errorMessageKey(failure.code))}</FormAlert>
      )}
      <Button type="submit" isBusy={isSubmitting}>
        {t("auth.login.submit")}
      </Button>
    </form>
  );
}

function useLogin() {
  const { signIn } = useSession();
  const navigate = useNavigate();

  return useFormSubmit(
    (form) => login(readField(form, "identifier"), readField(form, "password")),
    (user) => {
      signIn(user);
      void navigate(HOME_PATH);
    },
  );
}

export function LoginPage() {
  const { t } = useTranslation();
  const titleId = useId();
  usePageTitle(t("auth.login.title"));
  const providers = useProviders();
  const { isSubmitting, failure, handleSubmit } = useLogin();

  return (
    <section aria-labelledby={titleId}>
      <h1 id={titleId}>{t("auth.login.title")}</h1>
      <LoginForm
        isSubmitting={isSubmitting}
        failure={failure}
        onSubmit={handleSubmit}
      />
      {failure?.code === ACCOUNT_NOT_CONFIRMED && (
        <ResendConfirmationForm onResend={resendConfirmation} />
      )}
      <ProviderLinks
        providers={providers}
        buildHref={(providerId) => oidcStartUrl(providerId, HOME_PATH)}
      />
      <p>
        <Link to="/register">{t("auth.login.noAccount")}</Link>
      </p>
    </section>
  );
}
