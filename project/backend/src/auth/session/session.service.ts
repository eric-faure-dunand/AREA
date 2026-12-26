import { randomUUID } from "node:crypto";
import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { sessions, sessionRefreshTokens } from "../../../db/schema";
import { DatabaseService } from "../../database/database.service";
import { CurrentUserService } from "../currentUser.service";
import { CurrentUserDto, SessionTokensDto } from "../dto/session.dto";
import {
  SessionAccessProof,
  SessionAccessTokenService,
} from "./sessionAccessToken.service";
import { SessionExpiredException } from "./sessionExpired.exception";
import { createRefreshToken, hashRefreshToken } from "./sessionRefreshToken";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1_000;
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };
export const UNAUTHENTICATED = {
  code: "UNAUTHENTICATED",
  message: "Unauthenticated",
};

type SessionTransaction = Pick<
  DatabaseService["db"],
  "select" | "update" | "insert"
>;

type Session = Pick<
  typeof sessions.$inferSelect,
  "id" | "userId" | "expiresAt"
>;

export interface SessionProofs {
  accessToken?: string;
  refreshToken?: string;
}

interface RefreshedSession {
  user: CurrentUserDto;
  tokens: SessionTokensDto;
  expiresAt: Date;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly accessTokens: SessionAccessTokenService,
    private readonly currentUser: CurrentUserService,
  ) {}

  /** Ouvre une session pour un compte AREA dont l'identité a déjà été vérifiée. */
  async issue(userId: string): Promise<SessionTokensDto> {
    try {
      const sessionId = randomUUID();
      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + SESSION_TTL_MS);

      return await this.databaseService.db.transaction(async (transaction) => {
        await transaction
          .insert(sessions)
          .values({ id: sessionId, userId, createdAt, expiresAt });
        return this.issueTokens(
          transaction,
          { id: sessionId, userId, expiresAt },
          createdAt,
        );
      });
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  /** Renouvelle les jetons sans prolonger la durée de vie de la session. */
  async refresh(refreshToken: string): Promise<RefreshedSession> {
    let result: RefreshedSession | null;
    try {
      result = await this.databaseService.db.transaction((transaction) =>
        this.rotate(transaction, hashRefreshToken(refreshToken)),
      );
    } catch (error) {
      // La transaction a annulé la consommation et l'insertion avant le refus.
      if (error instanceof SessionExpiredException) {
        throw error;
      }
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }

    // Le refus doit suivre le commit pour conserver la révocation en cas de rejeu.
    if (!result) {
      throw new SessionExpiredException();
    }
    return result;
  }

  /** Révoque uniquement la session prouvée, sans renouveler ses jetons. */
  async revoke({ accessToken, refreshToken }: SessionProofs): Promise<void> {
    let isRevoked = false;
    try {
      const access =
        accessToken === undefined
          ? null
          : await this.accessTokens.verifyForRevocation(accessToken);
      if (access || accessToken === undefined) {
        const tokenHash =
          refreshToken === undefined
            ? undefined
            : hashRefreshToken(refreshToken);
        isRevoked = await this.databaseService.db.transaction((transaction) =>
          this.revokeSession(transaction, access, tokenHash),
        );
      }
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    if (!isRevoked) {
      throw new UnauthorizedException(UNAUTHENTICATED);
    }
  }

  private async revokeSession(
    transaction: SessionTransaction,
    access: SessionAccessProof | null,
    tokenHash: string | undefined,
  ): Promise<boolean> {
    const proof = access
      ? { sessionId: access.identity.sessionId }
      : tokenHash && { tokenHash };
    if (!proof) {
      return false;
    }

    const session = await this.lockSession(transaction, proof);
    if (session?.revokedAt !== null) {
      return false;
    }
    if (!(await this.hasValidProof(transaction, session, access, tokenHash))) {
      return false;
    }
    const revoked = await transaction
      .update(sessions)
      .set({ revokedAt: sql`clock_timestamp()` })
      .where(
        and(
          eq(sessions.id, session.id),
          gt(sessions.expiresAt, sql`clock_timestamp()`),
        ),
      )
      .returning({ id: sessions.id });
    return revoked.length === 1;
  }

  private async hasValidProof(
    transaction: SessionTransaction,
    session: Session,
    access: SessionAccessProof | null,
    tokenHash: string | undefined,
  ): Promise<boolean> {
    if (access && session.userId !== access.identity.userId) {
      return false;
    }
    if (tokenHash) {
      const token = await this.readRefreshToken(
        transaction,
        session.id,
        tokenHash,
      );
      return token?.consumedAt === null;
    }
    // Sans refresh courant, le JWT doit encore être valide après l'attente du verrou.
    return access !== null && access.expiresAt.getTime() > Date.now();
  }

  private async rotate(
    transaction: SessionTransaction,
    tokenHash: string,
  ): Promise<RefreshedSession | null> {
    const session = await this.lockSession(transaction, { tokenHash });
    if (session?.revokedAt !== null) {
      return null;
    }

    // Une rotation concurrente a pu consommer le jeton pendant l'attente du verrou.
    const token = await this.readRefreshToken(
      transaction,
      session.id,
      tokenHash,
    );
    if (!token) {
      return null;
    }
    if (token.consumedAt !== null) {
      await transaction
        .update(sessions)
        .set({ revokedAt: token.now })
        .where(eq(sessions.id, session.id));
      return null;
    }
    if (session.expiresAt <= token.now) {
      return null;
    }

    await this.consumeRefreshToken(transaction, token.id, token.now);
    const tokens = await this.issueTokens(transaction, session, token.now);
    const user = await this.currentUser.load(session.userId, transaction);
    return { user, tokens, expiresAt: session.expiresAt };
  }

  private async lockSession(
    transaction: SessionTransaction,
    proof: { sessionId: string } | { tokenHash: string },
  ) {
    const target =
      "sessionId" in proof
        ? proof.sessionId
        : transaction
            .select({ sessionId: sessionRefreshTokens.sessionId })
            .from(sessionRefreshTokens)
            .where(eq(sessionRefreshTokens.tokenHash, proof.tokenHash));
    const locked = await transaction
      .select({
        id: sessions.id,
        userId: sessions.userId,
        expiresAt: sessions.expiresAt,
        revokedAt: sessions.revokedAt,
      })
      .from(sessions)
      .where(eq(sessions.id, target))
      .for("update");
    return locked.at(0);
  }

  private async readRefreshToken(
    transaction: SessionTransaction,
    sessionId: string,
    tokenHash: string,
  ) {
    const rows = await transaction
      .select({
        id: sessionRefreshTokens.id,
        consumedAt: sessionRefreshTokens.consumedAt,
        now: sql`clock_timestamp()`.mapWith(sessionRefreshTokens.createdAt),
      })
      .from(sessionRefreshTokens)
      .where(
        and(
          eq(sessionRefreshTokens.sessionId, sessionId),
          eq(sessionRefreshTokens.tokenHash, tokenHash),
        ),
      );
    return rows.at(0);
  }

  private async consumeRefreshToken(
    transaction: SessionTransaction,
    tokenId: string,
    consumedAt: Date,
  ): Promise<void> {
    const consumed = await transaction
      .update(sessionRefreshTokens)
      .set({ consumedAt })
      .where(
        and(
          eq(sessionRefreshTokens.id, tokenId),
          isNull(sessionRefreshTokens.consumedAt),
        ),
      )
      .returning({ id: sessionRefreshTokens.id });
    if (consumed.length !== 1) {
      throw new Error("Refresh token consumption failed");
    }
  }

  private async issueTokens(
    transaction: SessionTransaction,
    session: Session,
    createdAt: Date,
  ): Promise<SessionTokensDto> {
    const refreshToken = createRefreshToken();
    await transaction.insert(sessionRefreshTokens).values({
      sessionId: session.id,
      tokenHash: hashRefreshToken(refreshToken),
      createdAt,
    });
    const access = await this.accessTokens.sign(
      { userId: session.userId, sessionId: session.id },
      session.expiresAt,
    );
    return { ...access, refreshToken };
  }
}
