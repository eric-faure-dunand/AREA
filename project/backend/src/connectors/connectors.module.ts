import { Module } from "@nestjs/common";
import { OAUTH_PROVIDERS } from "../serviceOAuth/oauthProvider";
import { ConnectorRegistry } from "./connectorRegistry";
import {
  DECLARED_OAUTH_PROVIDERS,
  DECLARED_SERVICES,
} from "./declaredConnectors";

export { ConnectorRegistry } from "./connectorRegistry";

/**
 * Construit le registre des connecteurs au démarrage et fournit leurs
 * autorisations OAuth2 au flux de connexion. Une déclaration incohérente fait
 * échouer le démarrage du serveur.
 */
@Module({
  providers: [
    {
      provide: ConnectorRegistry,
      useFactory: () => new ConnectorRegistry(DECLARED_SERVICES),
    },
    { provide: OAUTH_PROVIDERS, useValue: DECLARED_OAUTH_PROVIDERS },
  ],
  exports: [ConnectorRegistry, OAUTH_PROVIDERS],
})
export class ConnectorsModule {}
