import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import BuilderPage from "./builder/BuilderPage";
import RegisterPage from "./RegisterPage";

const PAGES = [
  { hash: "#/", key: "nav.register" },
  { hash: "#/liste", key: "nav.list" },
  { hash: "#/canvas", key: "nav.canvas" },
] as const;

/** Page courante lue dans l'ancre de l'URL : pas de routeur pour un PoC. */
function useHash() {
  const [hash, setHash] = useState(window.location.hash || "#/");
  useEffect(() => {
    const update = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return hash;
}

export default function App() {
  const { t, i18n } = useTranslation();
  const hash = useHash();
  const builder = hash === "#/liste" ? "list" : hash === "#/canvas" ? "canvas" : null;

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  return (
    <>
      <header>
        <p className="brand">AREA · PoC React</p>
        <nav aria-label={t("nav.label")}>
          <ul>
            {PAGES.map((page) => (
              <li key={page.hash}>
                <a href={page.hash} aria-current={hash === page.hash ? "page" : undefined}>
                  {t(page.key)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <label>
          {t("lang.label")}
          <select value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)}>
            <option value="fr" lang="fr">{t("lang.fr")}</option>
            <option value="en" lang="en">{t("lang.en")}</option>
          </select>
        </label>
      </header>
      <main className={builder ? "wide" : undefined}>
        {builder ? <BuilderPage key={builder} form={builder} /> : <RegisterPage />}
      </main>
    </>
  );
}
