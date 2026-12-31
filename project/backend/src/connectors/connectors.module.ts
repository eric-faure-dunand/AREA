import { Module } from "@nestjs/common";
import { ConnectorRegistry } from "./connectorRegistry";
import { DECLARED_SERVICES } from "./declaredServices";

export { ConnectorRegistry } from "./connectorRegistry";

/**
 * Construit le registre des connecteurs au démarrage. Une déclaration
 * incohérente fait échouer le démarrage du serveur.
 */
@Module({
  providers: [
    {
      provide: ConnectorRegistry,
      useFactory: () => new ConnectorRegistry(DECLARED_SERVICES),
    },
  ],
  exports: [ConnectorRegistry],
})
export class ConnectorsModule {}
