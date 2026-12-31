import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_PIPE } from "@nestjs/core";
import { AuthModule } from "./auth/auth.module";
import { ApiValidationPipe } from "./common/validation/apiValidation.pipe";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";
import { ServiceConnectionsModule } from "./serviceConnections/serviceConnections.module";
import { ServiceOAuthModule } from "./serviceOAuth/serviceOAuth.module";
import { WorkflowsModule } from "./workflows/workflows.module";

/** Module racine : assemble la configuration et les modules de domaine. */
@Module({
  imports: [
    ConfigModule.forRoot(),
    DatabaseModule,
    HealthModule,
    AuthModule,
    ServiceConnectionsModule,
    ServiceOAuthModule,
    WorkflowsModule,
  ],
  providers: [{ provide: APP_PIPE, useClass: ApiValidationPipe }],
})
export class AppModule {}
