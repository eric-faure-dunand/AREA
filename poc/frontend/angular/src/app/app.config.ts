import { type ApplicationConfig, provideBrowserGlobalErrorListeners } from "@angular/core";
import { provideTranslateLoader, provideTranslateService, type TranslateLoader } from "@ngx-translate/core";
import { of } from "rxjs";
import en from "../../../shared/locales/en.json";
import fr from "../../../shared/locales/fr.json";

/**
 * Traductions communes aux quatre candidats (W2), chargées depuis le bundle.
 * L'i18n intégrée d'Angular (@angular/localize) produit un build par langue :
 * ngx-translate est utilisé pour changer de langue sans recharger la page.
 */
class BundledLoader implements TranslateLoader {
  getTranslation(lang: string) {
    return of(lang === "en" ? en : fr);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideTranslateService({
      loader: provideTranslateLoader(BundledLoader),
      fallbackLang: "fr",
      lang: "fr",
    }),
  ],
};
