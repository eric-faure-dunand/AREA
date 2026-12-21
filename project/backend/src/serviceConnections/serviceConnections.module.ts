import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { ServiceConnectionsService } from "./serviceConnections.service";

@Module({
  imports: [DatabaseModule],
  providers: [ServiceConnectionsService],
  exports: [ServiceConnectionsService],
})
export class ServiceConnectionsModule {}
