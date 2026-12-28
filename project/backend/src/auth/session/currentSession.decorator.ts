import type { IncomingHttpHeaders } from "node:http";
import {
  createParamDecorator,
  InternalServerErrorException,
} from "@nestjs/common";
import { INTERNAL_ERROR } from "../../common/errors/internalError";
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
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    return sessionIdentity;
  },
);
