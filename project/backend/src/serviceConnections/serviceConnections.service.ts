import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { sql } from "drizzle-orm";
import { serviceConnections } from "../../db/schema";
import { DatabaseService } from "../database/database.service";

const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

type ReplaceServiceConnectionInput = Pick<
  typeof serviceConnections.$inferInsert,
  "userId" | "serviceId" | "scopes" | "expiresAt" | "status" | "account"
> & {
  encryptedCredentials: Pick<
    typeof serviceConnections.$inferInsert,
    "accessTokenEncrypted" | "refreshTokenEncrypted" | "webhookUrlEncrypted"
  >;
};

@Injectable()
export class ServiceConnectionsService {
  constructor(private readonly databaseService: DatabaseService) {}

  /** Reçoit les credentials déjà chiffrés et remplace l'autorisation complète. */
  async replace(input: ReplaceServiceConnectionInput): Promise<{ id: string }> {
    const { userId, serviceId, encryptedCredentials, scopes, status } = input;
    const replacement = {
      accessTokenEncrypted: encryptedCredentials.accessTokenEncrypted ?? null,
      refreshTokenEncrypted: encryptedCredentials.refreshTokenEncrypted ?? null,
      webhookUrlEncrypted: encryptedCredentials.webhookUrlEncrypted ?? null,
      expiresAt: input.expiresAt ?? null,
      account: input.account ?? null,
      scopes,
      status,
    };

    try {
      const [connection] = await this.databaseService.db
        .insert(serviceConnections)
        .values({ userId, serviceId, ...replacement })
        .onConflictDoUpdate({
          target: [serviceConnections.userId, serviceConnections.serviceId],
          set: { ...replacement, updatedAt: sql`clock_timestamp()` },
        })
        .returning({ id: serviceConnections.id });
      return connection;
    } catch {
      // Une erreur Drizzle peut contenir les valeurs de la requête.
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }
}
