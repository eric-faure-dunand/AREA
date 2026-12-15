import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { usePageTitle } from "../hooks/usePageTitle";
import { useSession } from "../hooks/useSession";

export function HomePage() {
  const { t } = useTranslation();
  const titleId = useId();
  usePageTitle(t("home.title"));
  const { status, user } = useSession();

  return (
    <section aria-labelledby={titleId}>
      <h1 id={titleId}>{t("home.title")}</h1>
      {status === "authenticated" && user !== null && (
        <p>{t("home.greeting", { username: user.username })}</p>
      )}
      {status === "anonymous" && (
        <>
          <p>{t("home.intro")}</p>
          <ul>
            <li>
              <Link to="/login">{t("home.signIn")}</Link>
            </li>
            <li>
              <Link to="/register">{t("home.register")}</Link>
            </li>
          </ul>
        </>
      )}
    </section>
  );
}
