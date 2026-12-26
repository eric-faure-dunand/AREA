import type { IncomingHttpHeaders } from "node:http";
import { BadRequestException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { INVALID_REQUEST } from "../common/validation/apiValidation.pipe";
import { AuthService } from "./auth.service";
import { CurrentUserService } from "./currentUser.service";
import { LoginDto } from "./dto/login.dto";
import { RefreshSessionDto } from "./dto/refreshSession.dto";
import { CurrentUserDto, SessionTokensDto } from "./dto/session.dto";
import { SessionService } from "./session/session.service";
import {
  getLogoutProofs,
  getRefreshToken,
  getSessionTransport,
} from "./session/sessionHttp";

@Injectable()
export class SessionHttpService {
  constructor(
    private readonly config: ConfigService,
    private readonly auth: AuthService,
    private readonly currentUser: CurrentUserService,
    private readonly sessions: SessionService,
  ) {}

  async refresh(input: RefreshSessionDto, headers: IncomingHttpHeaders) {
    const transport = getSessionTransport(headers, this.config);
    const token = getRefreshToken(input, headers, transport);
    const session = await this.sessions.refresh(token);
    return { ...session, ...transport };
  }

  async logout(input: RefreshSessionDto, headers: IncomingHttpHeaders) {
    const transport = getSessionTransport(headers, this.config);
    const proofs = getLogoutProofs(input, headers, transport);
    await this.sessions.revoke(proofs);
    return transport;
  }

  /** Contrôle le transport avant de vérifier le compte et d'émettre la session. */
  async login(
    input: LoginDto,
    headers: IncomingHttpHeaders,
  ): Promise<{
    user: CurrentUserDto;
    tokens: SessionTokensDto;
    isMobile: boolean;
    isSecure: boolean;
  }> {
    const transport = getSessionTransport(headers, this.config);
    if (headers.authorization !== undefined) {
      throw new BadRequestException(INVALID_REQUEST);
    }

    const { id } = await this.auth.verifyLocalCredentials(input);
    const user = await this.currentUser.load(id);
    const tokens = await this.sessions.issue(id);
    return { user, tokens, ...transport };
  }
}
