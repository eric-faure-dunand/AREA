import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { sessions, sessionRefreshTokens } from "../../../db/schema";
import { DatabaseService } from "../../database/database.service";
import { SessionAccessTokenService } from "./sessionAccessToken.service";

const REFRESH_TOKEN_BYTES = 32;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1_000;
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

@Injectable()
export class SessionService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly accessTokens: SessionAccessTokenService,
  ) {}

  /** Ouvre une session pour un compte AREA dont l'identité a déjà été vérifiée. */
  async issue(
    userId: string,
  ): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    try {
      const sessionId = randomUUID();
      const refreshToken =
        randomBytes(REFRESH_TOKEN_BYTES).toString("base64url");
      const tokenHash = createHash("sha256").update(refreshToken).digest("hex");
      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + SESSION_TTL_MS);

      return await this.databaseService.db.transaction(async (transaction) => {
        await transaction
          .insert(sessions)
          .values({ id: sessionId, userId, createdAt, expiresAt });
        await transaction
          .insert(sessionRefreshTokens)
          .values({ sessionId, tokenHash, createdAt });
        const access = await this.accessTokens.sign(
          { userId, sessionId },
          expiresAt,
        );
        return { ...access, refreshToken };
      });
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }
}
