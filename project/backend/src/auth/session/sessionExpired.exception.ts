import { UnauthorizedException } from "@nestjs/common";

export class SessionExpiredException extends UnauthorizedException {
  constructor() {
    super({ code: "SESSION_EXPIRED", message: "Session expired" });
  }
}
