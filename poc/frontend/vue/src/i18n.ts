import { createI18n } from "vue-i18n";
import en from "../../shared/locales/en.json";
import fr from "../../shared/locales/fr.json";

/** Traductions communes aux quatre candidats (W2). */
export const i18n = createI18n({
  legacy: false,
  locale: "fr",
  fallbackLocale: "fr",
  messages: { fr, en },
});
