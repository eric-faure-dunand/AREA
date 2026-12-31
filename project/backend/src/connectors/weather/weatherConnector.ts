import { Connector } from "../connector";
import { WEATHER_SERVICE } from "./weatherDeclaration";

/** Open-Meteo : aucune clé ni connexion de l'utilisateur. */
export const WEATHER_CONNECTOR: Connector = { service: WEATHER_SERVICE };
