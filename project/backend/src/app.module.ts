import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";

/** Module racine : assemble la configuration et les modules de domaine. */
@Module({
  imports: [ConfigModule.forRoot(), DatabaseModule, HealthModule],
})
export class AppModule {}
