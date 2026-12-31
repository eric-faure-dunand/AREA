import { Connector } from "./connector";
import { DISCORD_CONNECTOR } from "./discord/discordConnector";
import { GITHUB_CONNECTOR } from "./github/githubConnector";
import { GOOGLE_CONNECTOR } from "./google/googleConnector";
import { INSTAGRAM_CONNECTOR } from "./instagram/instagramConnector";
import { NASA_CONNECTOR } from "./nasa/nasaConnector";
import { WEATHER_CONNECTOR } from "./weather/weatherConnector";

/**
 * Connecteurs enregistrés au démarrage, dans l'ordre du catalogue. Ajouter un
 * service, c'est écrire son dossier et l'ajouter ici, sans toucher au moteur
 * ni au flux OAuth2 (ARCH-6).
 */
export const DECLARED_CONNECTORS: readonly Connector[] = [
  NASA_CONNECTOR,
  DISCORD_CONNECTOR,
  GITHUB_CONNECTOR,
  GOOGLE_CONNECTOR,
  INSTAGRAM_CONNECTOR,
  WEATHER_CONNECTOR,
];

export const DECLARED_SERVICES = DECLARED_CONNECTORS.map(
  (connector) => connector.service,
);

export const DECLARED_OAUTH_PROVIDERS = DECLARED_CONNECTORS.flatMap(
  (connector) => (connector.oauth === undefined ? [] : [connector.oauth]),
);
