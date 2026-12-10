import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { HealthModule } from "./health/health.module";

/** Module racine : assemble la configuration et les modules de domaine. */
@Module({
  imports: [ConfigModule.forRoot(), HealthModule],
})
export class AppModule {}
