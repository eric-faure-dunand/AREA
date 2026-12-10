import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { HealthService } from "./health.service";

/** Domaine « santé » : indique que le serveur est démarré. */
@Module({
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
