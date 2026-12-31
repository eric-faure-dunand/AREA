import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ConnectorsModule } from "../connectors/connectors.module";
import { CredentialEncryptionModule } from "../credentialEncryption/credentialEncryption.module";
import { DatabaseModule } from "../database/database.module";
import { ServiceConnectionsModule } from "../serviceConnections/serviceConnections.module";
import { AuthorizationRequestsService } from "./authorizationRequests.service";
import { DECLARED_OAUTH_PROVIDERS } from "./declaredProviders";
import { OAuthClientsService } from "./oauthClients.service";
import { OAUTH_PROVIDERS } from "./oauthProvider";
import { ServiceOAuthController } from "./serviceOAuth.controller";
import { ServiceOAuthService } from "./serviceOAuth.service";

/** Connexion des services par OAuth2 ; `ServiceOAuthService.start` sert à C7. */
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
    { provide: OAUTH_PROVIDERS, useValue: DECLARED_OAUTH_PROVIDERS },
  ],
  exports: [ServiceOAuthService],
})
export class ServiceOAuthModule {}
