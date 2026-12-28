import { createHash, randomBytes } from "node:crypto";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from "@nestjs/common";
import { and, eq, isNotNull, sql, SQL } from "drizzle-orm";
import { accountConfirmationTokens, users } from "../../db/schema";
import { INTERNAL_ERROR } from "../common/errors/internalError";
import { DatabaseService } from "../database/database.service";

const TOKEN_BYTES = 32;
const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1_000;
const RESEND_DELAY_SECONDS = 60;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

@Injectable()
export class AccountConfirmationService {
  constructor(private readonly databaseService: DatabaseService) {}

  /** Émet le premier jeton d'un compte local non confirmé. */
  issue(userId: string): Promise<string | null> {
    return this.issueToken(userId);
  }

  /** Renouvelle le jeton si le compte est éligible et le délai écoulé. */
  resend(userId: string): Promise<string | null> {
    const delayElapsed = sql`${accountConfirmationTokens.createdAt}
      + ${RESEND_DELAY_SECONDS}::integer * interval '1 second' <= excluded.created_at`;
    return this.issueToken(userId, delayElapsed);
  }

  private async issueToken(
    userId: string,
    replacementCondition?: SQL,
  ): Promise<string | null> {
    try {
      return await this.databaseService.db.transaction(async (transaction) => {
        const isEligible = await this.lockEligibleAccount(transaction, userId);
        if (!isEligible) {
          return null;
        }

        const token = randomBytes(TOKEN_BYTES).toString("base64url");
        const tokenHash = hashToken(token);
        const {
          rows: [{ issuedAtMs }],
        } = await transaction.execute<{ issuedAtMs: number }>(sql`
          SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)
            ::double precision AS "issuedAtMs"
        `);
        const createdAt = new Date(issuedAtMs);
        const expiresAt = new Date(issuedAtMs + TOKEN_LIFETIME_MS);
        const confirmation = { tokenHash, createdAt, expiresAt };

        const insertion = transaction
          .insert(accountConfirmationTokens)
          .values({ userId, ...confirmation });
        const target = accountConfirmationTokens.userId;
        const query = replacementCondition
          ? insertion.onConflictDoUpdate({
              target,
              set: confirmation,
              setWhere: replacementCondition,
            })
          : insertion.onConflictDoNothing({ target });
        const rows = await query.returning({ userId: target });
        return rows.length === 0 ? null : token;
      });
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  /** Verrouille le compte s'il est local et non confirmé ; faux sinon. */
  private async lockEligibleAccount(
    transaction: Pick<DatabaseService["db"], "select">,
    userId: string,
  ): Promise<boolean> {
    const accounts = await transaction
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, userId),
          eq(users.confirmed, false),
          isNotNull(users.passwordHash),
        ),
      )
      .for("update");
    return accounts.length > 0;
  }

  async confirm(token: string): Promise<void> {
    let outcome: "TOKEN_INVALID" | "TOKEN_EXPIRED" | undefined;
    try {
      outcome = await this.databaseService.db.transaction(
        async (transaction) => {
          const tokenHash = hashToken(token);
          const candidates = await transaction
            .select({ userId: accountConfirmationTokens.userId })
            .from(accountConfirmationTokens)
            .where(eq(accountConfirmationTokens.tokenHash, tokenHash));
          const candidate = candidates.at(0);
          if (!candidate) {
            return "TOKEN_INVALID";
          }

          const { userId } = candidate;
          const isEligible = await this.lockEligibleAccount(
            transaction,
            userId,
          );
          if (!isEligible) {
            return "TOKEN_INVALID";
          }

          // L'émission peut avoir remplacé le jeton pendant l'attente du verrou.
          const match = and(
            eq(accountConfirmationTokens.userId, userId),
            eq(accountConfirmationTokens.tokenHash, tokenHash),
          );
          const confirmations = await transaction
            .select({
              expired: sql<boolean>`${accountConfirmationTokens.expiresAt} <= clock_timestamp()`,
            })
            .from(accountConfirmationTokens)
            .where(match);
          const confirmation = confirmations.at(0);
          if (!confirmation) {
            return "TOKEN_INVALID";
          }
          if (confirmation.expired) {
            return "TOKEN_EXPIRED";
          }

          await transaction
            .update(users)
            .set({ confirmed: true, updatedAt: sql`clock_timestamp()` })
            .where(eq(users.id, userId));
          await transaction.delete(accountConfirmationTokens).where(match);
          return undefined;
        },
      );
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }

    if (outcome) {
      throw new BadRequestException({
        code: outcome,
        message:
          outcome === "TOKEN_EXPIRED" ? "Token expired" : "Token invalid",
      });
    }
  }
}
