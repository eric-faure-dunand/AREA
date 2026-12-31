import { createHash } from "node:crypto";
import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { eq, lte, sql } from "drizzle-orm";
import { serviceAuthorizationRequests } from "../../db/schema";
import { INTERNAL_ERROR } from "../common/errors/internalError";
import { CredentialEncryptionService } from "../credentialEncryption/credentialEncryption.service";
import { DatabaseService } from "../database/database.service";

const REQUEST_LIFETIME_SECONDS = 10 * 60;
const CODE_VERIFIER_FIELD = "codeVerifier";

type RequestRow = typeof serviceAuthorizationRequests.$inferSelect;

export type AuthorizationRequest = Pick<
  RequestRow,
  "userId" | "serviceId" | "client" | "returnTo"
> & {
  /** Secret PKCE en clair ; il est chiffré au repos. */
  codeVerifier: string | null;
};

export type ConsumedAuthorizationRequest = AuthorizationRequest & {
  expired: boolean;
};

function hashState(state: string): string {
  return createHash("sha256").update(state).digest("hex");
}

/** Demandes de connexion en attente : le `state` est un ticket à usage unique. */
@Injectable()
export class AuthorizationRequestsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly encryption: CredentialEncryptionService,
  ) {}

  /** Enregistre la demande pour dix minutes et purge les demandes expirées. */
  async create(state: string, request: AuthorizationRequest): Promise<void> {
    const { codeVerifier, ...stored } = request;
    const { userId, serviceId } = request;
    const table = serviceAuthorizationRequests;
    const codeVerifierEncrypted =
      codeVerifier === null
        ? null
        : this.encryption.encrypt(codeVerifier, {
            userId,
            serviceId,
            field: CODE_VERIFIER_FIELD,
          });
    try {
      await this.databaseService.db
        .delete(table)
        .where(lte(table.expiresAt, sql`clock_timestamp()`));
      await this.databaseService.db.insert(table).values({
        ...stored,
        stateHash: hashState(state),
        codeVerifierEncrypted,
        expiresAt: sql`clock_timestamp()
          + ${REQUEST_LIFETIME_SECONDS}::integer * interval '1 second'`,
      });
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  /** Supprime la demande et la renvoie : un second retour ne la trouve plus. */
  async consume(
    state: string,
  ): Promise<ConsumedAuthorizationRequest | undefined> {
    const table = serviceAuthorizationRequests;
    let rows;
    try {
      rows = await this.databaseService.db
        .delete(table)
        .where(eq(table.stateHash, hashState(state)))
        .returning({
          userId: table.userId,
          serviceId: table.serviceId,
          client: table.client,
          returnTo: table.returnTo,
          codeVerifierEncrypted: table.codeVerifierEncrypted,
          expired: sql<boolean>`${table.expiresAt} <= clock_timestamp()`,
        });
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    const row = rows.at(0);
    if (row === undefined) {
      return undefined;
    }
    const { codeVerifierEncrypted, ...request } = row;
    const { userId, serviceId } = request;
    return {
      ...request,
      codeVerifier:
        codeVerifierEncrypted === null
          ? null
          : this.encryption.decrypt(codeVerifierEncrypted, {
              userId,
              serviceId,
              field: CODE_VERIFIER_FIELD,
            }),
    };
  }
}
