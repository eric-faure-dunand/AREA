import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { type Catalogue, loadCatalogue, register, type RegisterError } from "./api";

type Component = Catalogue["services"][number]["actions"][number];

/** Page unique du PoC : inscription (W2, W3) et catalogue des services (W4, W5). */
export default function App() {
  const { t, i18n } = useTranslation();
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [catalogueFailed, setCatalogueFailed] = useState(false);
  const [result, setResult] = useState<RegisterError | "OK" | null>(null);

  useEffect(() => {
    loadCatalogue()
      .then(setCatalogue)
      .catch(() => setCatalogueFailed(true));
  }, []);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const error = await register(String(form.get("email")), String(form.get("password")));
    setResult(error ?? "OK");
  }

  const names = (components: Component[]) =>
    components.map((c) => c.name).join(", ") || t("services.none");

  return (
    <>
      <header>
        <p className="brand">AREA · PoC React</p>
        <label>
          {t("lang.label")}
          <select value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)}>
            <option value="fr" lang="fr">{t("lang.fr")}</option>
            <option value="en" lang="en">{t("lang.en")}</option>
          </select>
        </label>
      </header>
      <main>
        <h1>{t("register.title")}</h1>
        <form onSubmit={onSubmit}>
          <label>
            {t("register.email")}
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            {t("register.password")}
            <input name="password" type="password" autoComplete="new-password" minLength={8} required />
          </label>
          <button type="submit">{t("register.submit")}</button>
        </form>
        {result === "OK" && <p role="status" className="message-ok">{t("register.success")}</p>}
        {result && result !== "OK" && (
          <p role="alert" className="message-error">{t(`register.errors.${result}`)}</p>
        )}

        <section aria-labelledby="services-title">
          <h2 id="services-title">{t("services.title")}</h2>
          {catalogueFailed ? (
            <p role="alert" className="message-error">{t("services.error")}</p>
          ) : !catalogue ? (
            <p>{t("services.loading")}</p>
          ) : (
            <ul className="services">
              {catalogue.services.map((service) => (
                <li key={service.id}>
                  <h3>{service.name}</h3>
                  {/* Texte venant du serveur : affiché tel quel, jamais interprété comme du HTML (W5). */}
                  <p>{service.description}</p>
                  <dl>
                    <dt>{t("services.actions")}</dt>
                    <dd>{names(service.actions)}</dd>
                    <dt>{t("services.reactions")}</dt>
                    <dd>{names(service.reactions)}</dd>
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
