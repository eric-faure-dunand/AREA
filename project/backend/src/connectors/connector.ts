import type { OAuthProvider } from "../serviceOAuth/oauthProvider";
import { ServiceDeclaration } from "./connectorContract";

/**
 * Un service et son autorisation, réunis dans son dossier
 * (`src/connectors/<service>/`). `oauth` décrit la connexion OAuth2 d'un
 * service dont C2 demande une connexion ; il porte le même identifiant.
 */
export interface Connector {
  service: ServiceDeclaration;
  oauth?: OAuthProvider;
}
