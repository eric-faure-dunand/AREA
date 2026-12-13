import { useTranslation } from "react-i18next";
import { LanguageSelect } from "./components/languageSelect";

export function App() {
  const { t } = useTranslation();

  return (
    <>
      <header>
        <LanguageSelect />
      </header>
      <main>
        <h1>{t("app.name")}</h1>
      </main>
    </>
  );
}
