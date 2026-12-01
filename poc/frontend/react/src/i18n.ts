import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../../shared/locales/en.json";
import fr from "../../shared/locales/fr.json";

/** Traductions communes aux quatre candidats (W2). */
i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: "fr",
  fallbackLng: "fr",
  // React échappe déjà le texte affiché.
  interpolation: { escapeValue: false },
});

export default i18n;
