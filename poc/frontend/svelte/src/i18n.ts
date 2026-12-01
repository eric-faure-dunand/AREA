import { addMessages, init } from "svelte-i18n";
import en from "../../shared/locales/en.json";
import fr from "../../shared/locales/fr.json";

/** Traductions communes aux quatre candidats (W2). */
addMessages("fr", fr);
addMessages("en", en);
init({ fallbackLocale: "fr", initialLocale: "fr" });
