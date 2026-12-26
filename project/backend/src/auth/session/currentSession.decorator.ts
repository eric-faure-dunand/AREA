import type { IncomingHttpHeaders } from "node:http";
import {
  createParamDecorator,
  InternalServerErrorException,
} from "@nestjs/common";
import type { SessionIdentity } from "./sessionAccessToken.service";

export interface SessionRequest {
  method: string;
  headers: IncomingHttpHeaders;
  sessionIdentity?: SessionIdentity;
}

export const CurrentSession = createParamDecorator<undefined, SessionIdentity>(
  (unused, context) => {
    const { sessionIdentity } = context
      .switchToHttp()
      .getRequest<SessionRequest>();
    if (!sessionIdentity) {
      throw new InternalServerErrorException({
        code: "INTERNAL_ERROR",
        message: "Internal error",
      });
    }
    return sessionIdentity;
  },
);
