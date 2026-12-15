import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { Provider } from "../api/auth";

interface ProviderLinksProps {
  providers: readonly Provider[];
  buildHref: (providerId: string) => string;
}

export function ProviderLinks({ providers, buildHref }: ProviderLinksProps) {
  const { t } = useTranslation();
  const titleId = useId();

  if (providers.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{t("auth.login.providers")}</h2>
      <ul className="provider-links">
        {providers.map((provider) => (
          <li key={provider.id}>
            <a
              className="button button--secondary"
              href={buildHref(provider.id)}
            >
              {t("auth.login.continueWith", { provider: provider.name })}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
