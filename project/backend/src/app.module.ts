import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_PIPE } from "@nestjs/core";
import { ApiValidationPipe } from "./common/validation/apiValidation.pipe";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";

/** Module racine : assemble la configuration et les modules de domaine. */
@Module({
  imports: [ConfigModule.forRoot(), DatabaseModule, HealthModule],
  providers: [{ provide: APP_PIPE, useClass: ApiValidationPipe }],
})
export class AppModule {}
