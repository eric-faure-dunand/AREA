import { Module } from "@nestjs/common";
import { ConnectorsModule } from "../connectors/connectors.module";
import { DatabaseModule } from "../database/database.module";
import { WorkflowsController } from "./workflows.controller";
import { WorkflowsService } from "./workflows.service";

/** Enregistre et relit les workflows de l'utilisateur connecté. */
@Module({
  imports: [DatabaseModule, ConnectorsModule],
  controllers: [WorkflowsController],
  providers: [WorkflowsService],
})
export class WorkflowsModule {}
