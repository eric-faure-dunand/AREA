import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import fr from "./fr.json";

export const SUPPORTED_LANGUAGES = ["fr", "en"] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

const FALLBACK_LANGUAGE: Language = "en";
const LANGUAGE_STORAGE_KEY = "area.language";
const LANGUAGE_CODE_LENGTH = 2;

export function isLanguage(value: string | null): value is Language {
  return SUPPORTED_LANGUAGES.some((language) => language === value);
}

export function detectLanguage(
  storedLanguage: string | null,
  browserLanguages: readonly string[],
): Language {
  if (isLanguage(storedLanguage)) {
    return storedLanguage;
  }
  for (const browserLanguage of browserLanguages) {
    const baseLanguage = browserLanguage
      .slice(0, LANGUAGE_CODE_LENGTH)
      .toLowerCase();
    if (isLanguage(baseLanguage)) {
      return baseLanguage;
    }
  }
  return FALLBACK_LANGUAGE;
}

export async function changeLanguage(language: Language): Promise<void> {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  document.documentElement.lang = language;
  await i18n.changeLanguage(language);
}

export async function initI18n(): Promise<void> {
  const language = detectLanguage(
    localStorage.getItem(LANGUAGE_STORAGE_KEY),
    navigator.languages,
  );
  document.documentElement.lang = language;
  await i18n.use(initReactI18next).init({
    resources: { fr: { translation: fr }, en: { translation: en } },
    lng: language,
    fallbackLng: FALLBACK_LANGUAGE,
    interpolation: { escapeValue: false },
  });
}
