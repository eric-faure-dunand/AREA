import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router";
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

function useAccountConfirmation(): Confirmation {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [confirmation, setConfirmation] = useState<Confirmation>(
    token === null
      ? { status: "failed", code: MISSING_TOKEN_ERROR }
      : { status: "pending" },
  );
  const activeRequest = useRef<{ token: string } | null>(null);

  useEffect(() => {
    if (token === null) {
      return;
    }
    // Remplace l'entrée d'historique sans y stocker le jeton.
    void navigate({ pathname, search, hash: "" }, { replace: true });
    if (activeRequest.current?.token === token) {
      return;
    }
    const request = { token };
    activeRequest.current = request;
    setConfirmation({ status: "pending" });
    void confirmAccount(token).then((result) => {
      if (activeRequest.current !== request) {
        return;
      }
      setConfirmation(
        result.ok
          ? { status: "confirmed" }
          : { status: "failed", code: result.code },
      );
    });
  }, [navigate, pathname, search, token]);

  return confirmation;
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
  const confirmation = useAccountConfirmation();

  return (
    <section aria-labelledby={titleId}>
      <h1 id={titleId}>{t("auth.confirm.title")}</h1>
      <ConfirmationResult confirmation={confirmation} />
    </section>
  );
}
