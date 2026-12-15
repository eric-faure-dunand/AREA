import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { confirmAccount, resendConfirmation } from "../api/auth";
import { FormAlert } from "../components/formAlert";
import { ResendConfirmationForm } from "../components/resendConfirmationForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { errorMessageKey } from "../i18n/errorMessage";

const MISSING_TOKEN_ERROR = "TOKEN_INVALID";

type Confirmation =
  | { status: "pending" }
  | { status: "confirmed" }
  | { status: "failed"; code: string };

function useAccountConfirmation(token: string | null): Confirmation {
  const [confirmation, setConfirmation] = useState<Confirmation>({
    status: "pending",
  });
  const requestedToken = useRef<string | null>(null);

  useEffect(() => {
    if (token === null || requestedToken.current === token) {
      return;
    }
    requestedToken.current = token;
    void confirmAccount(token).then((result) => {
      setConfirmation(
        result.ok
          ? { status: "confirmed" }
          : { status: "failed", code: result.code },
      );
    });
  }, [token]);

  return token === null
    ? { status: "failed", code: MISSING_TOKEN_ERROR }
    : confirmation;
}

function ConfirmationResult({ confirmation }: { confirmation: Confirmation }) {
  const { t } = useTranslation();

  if (confirmation.status === "pending") {
    return <p role="status">{t("auth.confirm.pending")}</p>;
  }
  if (confirmation.status === "confirmed") {
    return (
      <>
        <FormAlert tone="success">{t("auth.confirm.success")}</FormAlert>
        <Link to="/login">{t("auth.confirm.signIn")}</Link>
      </>
    );
  }
  return (
    <>
      <FormAlert tone="error">
        {t(errorMessageKey(confirmation.code))}
      </FormAlert>
      <ResendConfirmationForm onResend={resendConfirmation} />
    </>
  );
}

export function ConfirmPage() {
  const { t } = useTranslation();
  const titleId = useId();
  usePageTitle(t("auth.confirm.title"));
  const [searchParams] = useSearchParams();
  const confirmation = useAccountConfirmation(searchParams.get("token"));

  return (
    <section aria-labelledby={titleId}>
      <h1 id={titleId}>{t("auth.confirm.title")}</h1>
      <ConfirmationResult confirmation={confirmation} />
    </section>
  );
}
