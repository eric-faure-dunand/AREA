import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { SessionPolicy } from "../../common/auth/sessionPolicy.decorator";
import { SessionRequest } from "./currentSession.decorator";
import { SessionAuthenticationService } from "./sessionAuthentication.service";
import { assertPrivateOrigin } from "./sessionHttp";

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authentication: SessionAuthenticationService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.get(SessionPolicy, context.getHandler());
    // La déconnexion vérifie ses propres preuves, même après expiration du JWT.
    if (policy === "public" || policy === "revocation") {
      return true;
    }

    const request = context.switchToHttp().getRequest<SessionRequest>();
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      assertPrivateOrigin(request.headers, this.config);
    }
    request.sessionIdentity = await this.authentication.authenticate(
      request.headers,
    );
    return true;
  }
}
