import { Controller, Get } from "@nestjs/common";
import { Public } from "../common/auth/sessionPolicy.decorator";
import { HealthService, HealthStatus } from "./health.service";

@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  getStatus(): HealthStatus {
    return this.healthService.getStatus();
  }
}
