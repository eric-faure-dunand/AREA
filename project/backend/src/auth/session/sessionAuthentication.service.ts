import type { IncomingHttpHeaders } from "node:http";
import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { sessions } from "../../../db/schema";
import { INTERNAL_ERROR } from "../../common/errors/internalError";
import { DatabaseService } from "../../database/database.service";
import { UNAUTHENTICATED } from "./session.service";
import {
  SessionAccessTokenService,
  SessionIdentity,
} from "./sessionAccessToken.service";
import { getAccessToken } from "./sessionHttp";

@Injectable()
export class SessionAuthenticationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly accessTokens: SessionAccessTokenService,
  ) {}

  /** Vérifie la session à chaque accès pour appliquer immédiatement sa révocation. */
  async authenticate(headers: IncomingHttpHeaders): Promise<SessionIdentity> {
    const token = getAccessToken(headers);
    const identity = token ? await this.accessTokens.verify(token) : null;
    if (!identity || !(await this.isActive(identity))) {
      throw new UnauthorizedException(UNAUTHENTICATED);
    }
    return identity;
  }

  private async isActive({
    userId,
    sessionId,
  }: SessionIdentity): Promise<boolean> {
    try {
      const rows = await this.database.db
        .select({ id: sessions.id })
        .from(sessions)
        .where(
          and(
            eq(sessions.id, sessionId),
            eq(sessions.userId, userId),
            isNull(sessions.revokedAt),
            gt(sessions.expiresAt, sql`clock_timestamp()`),
          ),
        );
      return rows.length === 1;
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }
}
