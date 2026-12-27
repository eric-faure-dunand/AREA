import { Controller, Get, Header } from "@nestjs/common";
import { CurrentSession, SessionIdentity } from "../auth/auth.module";
import { ServiceConnectionDto } from "./dto/serviceConnection.dto";
import { ServiceConnectionsService } from "./serviceConnections.service";

@Controller("api/services")
export class ServiceConnectionsController {
  constructor(private readonly connections: ServiceConnectionsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(
    @CurrentSession() session: SessionIdentity,
  ): Promise<ServiceConnectionDto[]> {
    return this.connections.list(session.userId);
  }
}
