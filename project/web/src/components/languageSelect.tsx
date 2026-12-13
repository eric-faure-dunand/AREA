import { type ChangeEvent, useId } from "react";
import { useTranslation } from "react-i18next";
import { changeLanguage, isLanguage, SUPPORTED_LANGUAGES } from "../i18n/i18n";

export function LanguageSelect() {
  const { t, i18n } = useTranslation();
  const selectId = useId();

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    const { value } = event.target;
    if (isLanguage(value)) {
      void changeLanguage(value);
    }
  }

  return (
    <div className="language-select">
      <label htmlFor={selectId}>{t("language.label")}</label>
      <select
        id={selectId}
        value={i18n.resolvedLanguage}
        onChange={handleChange}
      >
        {SUPPORTED_LANGUAGES.map((language) => (
          <option key={language} value={language} lang={language}>
            {t(`language.${language}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
