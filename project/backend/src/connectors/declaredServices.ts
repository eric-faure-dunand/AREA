import { ServiceDeclaration } from "./connectorContract";
import { DISCORD_SERVICE } from "./discord/discordDeclaration";
import { NASA_SERVICE } from "./nasa/nasaDeclaration";

/**
 * Services enregistrés au démarrage, dans l'ordre du catalogue. Ajouter un
 * service, c'est ajouter sa déclaration ici, sans toucher au moteur (ARCH-6).
 */
export const DECLARED_SERVICES: readonly ServiceDeclaration[] = [
  NASA_SERVICE,
  DISCORD_SERVICE,
];
