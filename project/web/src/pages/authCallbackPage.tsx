import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { fetchCurrentUser } from "../api/auth";
import { FormAlert } from "../components/formAlert";
import { usePageTitle } from "../hooks/usePageTitle";
import { useSession } from "../hooks/useSession";
import { errorMessageKey } from "../i18n/errorMessage";
import { safeReturnTo } from "./returnTo";

function useOidcCallback(
  errorCode: string | null,
  returnTo: string,
): string | null {
  const { signIn } = useSession();
  const navigate = useNavigate();
  const [failureCode, setFailureCode] = useState<string | null>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (errorCode !== null || hasStarted.current) {
      return;
    }
    hasStarted.current = true;
    void fetchCurrentUser().then((result) => {
      if (result.ok) {
        signIn(result.data);
        void navigate(returnTo, { replace: true });
      } else {
        setFailureCode(result.code);
      }
    });
  }, [errorCode, returnTo, signIn, navigate]);

  return errorCode ?? failureCode;
}

export function AuthCallbackPage() {
  const { t } = useTranslation();
  const titleId = useId();
  usePageTitle(t("auth.callback.title"));
  const [searchParams] = useSearchParams();
  const failureCode = useOidcCallback(
    searchParams.get("error"),
    safeReturnTo(searchParams.get("returnTo")),
  );

  return (
    <section aria-labelledby={titleId}>
      <h1 id={titleId}>{t("auth.callback.title")}</h1>
      {failureCode === null ? (
        <p role="status">{t("auth.callback.pending")}</p>
      ) : (
        <>
          <FormAlert tone="error">{t(errorMessageKey(failureCode))}</FormAlert>
          <Link to="/login">{t("auth.callback.backToLogin")}</Link>
        </>
      )}
    </section>
  );
}
