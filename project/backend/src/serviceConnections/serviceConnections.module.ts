import { Module } from "@nestjs/common";
import { CredentialEncryptionModule } from "../credentialEncryption/credentialEncryption.module";
import { DatabaseModule } from "../database/database.module";
import { ServiceConnectionsController } from "./serviceConnections.controller";
import { ServiceConnectionsService } from "./serviceConnections.service";

@Module({
  imports: [DatabaseModule, CredentialEncryptionModule],
  controllers: [ServiceConnectionsController],
  providers: [ServiceConnectionsService],
  exports: [ServiceConnectionsService],
})
export class ServiceConnectionsModule {}
