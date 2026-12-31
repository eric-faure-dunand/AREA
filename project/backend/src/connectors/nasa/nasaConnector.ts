import { Connector } from "../connector";
import { NASA_SERVICE } from "./nasaDeclaration";

/** NASA : clé d'API du serveur, aucune connexion de l'utilisateur. */
export const NASA_CONNECTOR: Connector = { service: NASA_SERVICE };
