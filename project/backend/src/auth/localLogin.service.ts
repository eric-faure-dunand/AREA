import type { IncomingHttpHeaders } from "node:http";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import { externalIdentities, users } from "../../db/schema";
import { DatabaseService } from "../database/database.service";
import { INVALID_REQUEST } from "../common/validation/apiValidation.pipe";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { CurrentUserDto, SessionTokensDto } from "./dto/session.dto";
import { SessionService } from "./session/session.service";

export const ACCESS_COOKIE = "area_session";
export const REFRESH_COOKIE = "area_refresh";
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };
const CSRF_ORIGIN_DENIED = {
  code: "CSRF_ORIGIN_DENIED",
  message: "Request origin not allowed",
};

@Injectable()
export class LocalLoginService {
  constructor(
    private readonly config: ConfigService,
    private readonly auth: AuthService,
    private readonly database: DatabaseService,
    private readonly sessions: SessionService,
  ) {}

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
    const isMobile = headers["x-area-client"] === "mobile";
    const isSecure = this.config.get<string>("NODE_ENV") === "production";
    this.assertOrigin(headers, isMobile, isSecure);

    const hasSessionCookie = headers.cookie?.split(";").some((cookie) => {
      const name = cookie.split("=", 1)[0].trim();
      return name === ACCESS_COOKIE || name === REFRESH_COOKIE;
    });
    if (
      headers.authorization !== undefined ||
      (isMobile && hasSessionCookie) ||
      (!isMobile && headers["x-area-client"] !== undefined)
    ) {
      throw new BadRequestException(INVALID_REQUEST);
    }

    const { id } = await this.auth.verifyLocalCredentials(input);
    const user = await this.loadUser(id);
    const tokens = await this.sessions.issue(id);
    return { user, tokens, isMobile, isSecure };
  }

  private assertOrigin(
    headers: IncomingHttpHeaders,
    isMobile: boolean,
    isSecure: boolean,
  ): void {
    const hasBrowserContext = [
      "origin",
      "referer",
      "sec-fetch-site",
      "sec-fetch-mode",
      "sec-fetch-dest",
      "sec-fetch-user",
    ].some((name) => headers[name] !== undefined);
    if (
      (!isMobile || hasBrowserContext) &&
      headers.origin !== this.getWebOrigin(isSecure)
    ) {
      throw new ForbiddenException(CSRF_ORIGIN_DENIED);
    }
  }

  private getWebOrigin(isSecure: boolean): string {
    const configured = this.config.get<unknown>("WEB_ORIGIN");
    const origin =
      typeof configured === "string" ? URL.parse(configured) : null;
    if (
      !origin ||
      (origin.protocol !== "https:" &&
        (isSecure || origin.protocol !== "http:")) ||
      origin.href !== `${origin.origin}/`
    ) {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    return origin.origin;
  }

  private async loadUser(id: string): Promise<CurrentUserDto> {
    try {
      const rows = await this.database.db
        .select({
          id: users.id,
          email: users.email,
          username: users.username,
          provider: externalIdentities.provider,
        })
        .from(users)
        .leftJoin(externalIdentities, eq(externalIdentities.userId, users.id))
        .where(eq(users.id, id))
        .orderBy(externalIdentities.provider);
      const account = rows.at(0);
      if (account) {
        return {
          id: account.id,
          email: account.email,
          username: account.username,
          identities: rows.flatMap(({ provider }) =>
            provider === null ? [] : [{ provider }],
          ),
        };
      }
    } catch {
      // Les détails PostgreSQL peuvent contenir des données du compte.
    }
    throw new InternalServerErrorException(INTERNAL_ERROR);
  }
}
