import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ConnectorsModule } from "../connectors/connectors.module";
import { CredentialEncryptionModule } from "../credentialEncryption/credentialEncryption.module";
import { DatabaseModule } from "../database/database.module";
import { ServiceConnectionsModule } from "../serviceConnections/serviceConnections.module";
import { AuthorizationRequestsService } from "./authorizationRequests.service";
import { OAuthClientsService } from "./oauthClients.service";
import { ServiceOAuthController } from "./serviceOAuth.controller";
import { ServiceOAuthService } from "./serviceOAuth.service";

/**
 * Connexion des services par OAuth2 ; les fournisseurs viennent des
 * connecteurs. `ServiceOAuthService.start` sert à C7.
 */
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    CredentialEncryptionModule,
    ServiceConnectionsModule,
    ConnectorsModule,
  ],
  controllers: [ServiceOAuthController],
  providers: [
    AuthorizationRequestsService,
    OAuthClientsService,
    ServiceOAuthService,
  ],
  exports: [ServiceOAuthService],
})
export class ServiceOAuthModule {}
