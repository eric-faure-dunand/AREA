import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import { serviceConnections } from "../../db/schema";
import {
  CredentialDecryptionError,
  CredentialEncryptionService,
} from "../credentialEncryption/credentialEncryption.service";
import { DatabaseService } from "../database/database.service";
import { SERVICE_AUTHORIZATIONS } from "../serviceAuthorization/serviceAuthorization";
import { ServiceConnectionDto } from "./dto/serviceConnection.dto";

const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

const CREDENTIAL_COLUMNS = {
  accessToken: "accessTokenEncrypted",
  refreshToken: "refreshTokenEncrypted",
  webhookUrl: "webhookUrlEncrypted",
} as const;

type CredentialField = keyof typeof CREDENTIAL_COLUMNS;

export type ServiceCredentials = Record<CredentialField, string | null>;

type ConnectionStatus = (typeof serviceConnections.$inferSelect)["status"];

export type ServiceConnectionSummary = Pick<
  typeof serviceConnections.$inferSelect,
  "serviceId" | "status" | "account"
>;

type ReplaceServiceConnectionInput = Pick<
  typeof serviceConnections.$inferInsert,
  "userId" | "serviceId" | "scopes" | "expiresAt" | "status" | "account"
> & {
  credentials: Partial<ServiceCredentials>;
};

export interface StoredServiceConnection {
  status: ConnectionStatus;
  credentials: ServiceCredentials;
}

type ReencryptionOutcome = "reencrypted" | "upToDate" | "unreadable";

export type ReencryptionSummary = Record<ReencryptionOutcome, number>;

type EncryptedCredentials = Record<
  (typeof CREDENTIAL_COLUMNS)[CredentialField],
  string | null
>;

@Injectable()
export class ServiceConnectionsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly credentialEncryption: CredentialEncryptionService,
  ) {}

  async replace(input: ReplaceServiceConnectionInput): Promise<{ id: string }> {
    const { userId, serviceId, credentials, scopes, status } = input;
    const encrypted = this.encryptCredentials(userId, serviceId, credentials);
    const replacement = {
      ...encrypted,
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

  async find(
    userId: string,
    serviceId: string,
  ): Promise<StoredServiceConnection | null> {
    const row = await this.selectConnection(userId, serviceId);
    if (row === undefined) {
      return null;
    }
    try {
      return {
        status: row.status,
        credentials: this.decryptCredentials(userId, serviceId, row),
      };
    } catch (error) {
      if (error instanceof CredentialDecryptionError) {
        await this.markReconnectRequired(userId, serviceId);
      }
      throw error;
    }
  }

  async reencryptAll(): Promise<ReencryptionSummary> {
    const summary = { reencrypted: 0, upToDate: 0, unreadable: 0 };
    try {
      const rows = await this.databaseService.db
        .select({ id: serviceConnections.id })
        .from(serviceConnections);
      for (const { id } of rows) {
        summary[await this.reencrypt(id)] += 1;
      }
      return summary;
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  /** Consulte les statuts persistés sans déchiffrer les credentials ni modifier les connexions. */
  async listByUser(userId: string): Promise<ServiceConnectionSummary[]> {
    try {
      return await this.databaseService.db
        .select({
          serviceId: serviceConnections.serviceId,
          status: serviceConnections.status,
          account: serviceConnections.account,
        })
        .from(serviceConnections)
        .where(eq(serviceConnections.userId, userId));
    } catch {
      // Une erreur Drizzle peut contenir l'identifiant du compte.
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  /** Tant que le catalogue est absent, C2 détermine les services à présenter. */
  async list(userId: string): Promise<ServiceConnectionDto[]> {
    const stored = await this.listByUser(userId);
    const byService = new Map(stored.map((row) => [row.serviceId, row]));

    return Object.entries(SERVICE_AUTHORIZATIONS).map(
      ([serviceId, authorization]) => {
        const row = byService.get(serviceId);
        const status =
          authorization.connection === "none"
            ? "not_required"
            : (row?.status ?? "not_connected");
        return {
          serviceId,
          status,
          account: status === "connected" ? (row?.account ?? null) : null,
        };
      },
    );
  }

  private reencrypt(id: string): Promise<ReencryptionOutcome> {
    return this.databaseService.db.transaction(async (transaction) => {
      const rows = await transaction
        .select()
        .from(serviceConnections)
        .where(eq(serviceConnections.id, id))
        .for("update");
      const row = rows.at(0);
      if (row === undefined || this.usesActiveKey(row)) {
        return "upToDate";
      }
      const { userId, serviceId } = row;
      try {
        const credentials = this.decryptCredentials(userId, serviceId, row);
        await transaction
          .update(serviceConnections)
          .set(this.encryptCredentials(userId, serviceId, credentials))
          .where(eq(serviceConnections.id, id));
        return "reencrypted";
      } catch (error) {
        if (error instanceof CredentialDecryptionError) {
          return "unreadable";
        }
        throw error;
      }
    });
  }

  private usesActiveKey(row: EncryptedCredentials): boolean {
    return Object.values(CREDENTIAL_COLUMNS).every((column) => {
      const stored = row[column];
      return stored === null || this.credentialEncryption.usesActiveKey(stored);
    });
  }

  private encryptCredentials(
    userId: string,
    serviceId: string,
    credentials: Partial<ServiceCredentials>,
  ): EncryptedCredentials {
    const encrypt = (field: CredentialField): string | null => {
      const value = credentials[field];
      return value
        ? this.credentialEncryption.encrypt(value, { userId, serviceId, field })
        : null;
    };
    return {
      accessTokenEncrypted: encrypt("accessToken"),
      refreshTokenEncrypted: encrypt("refreshToken"),
      webhookUrlEncrypted: encrypt("webhookUrl"),
    };
  }

  private decryptCredentials(
    userId: string,
    serviceId: string,
    row: EncryptedCredentials,
  ): ServiceCredentials {
    const decrypt = (field: CredentialField): string | null => {
      const stored = row[CREDENTIAL_COLUMNS[field]];
      return stored === null
        ? null
        : this.credentialEncryption.decrypt(stored, {
            userId,
            serviceId,
            field,
          });
    };
    return {
      accessToken: decrypt("accessToken"),
      refreshToken: decrypt("refreshToken"),
      webhookUrl: decrypt("webhookUrl"),
    };
  }

  private async selectConnection(userId: string, serviceId: string) {
    try {
      const rows = await this.databaseService.db
        .select({
          status: serviceConnections.status,
          accessTokenEncrypted: serviceConnections.accessTokenEncrypted,
          refreshTokenEncrypted: serviceConnections.refreshTokenEncrypted,
          webhookUrlEncrypted: serviceConnections.webhookUrlEncrypted,
        })
        .from(serviceConnections)
        .where(this.connectionOf(userId, serviceId));
      return rows.at(0);
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  private async markReconnectRequired(
    userId: string,
    serviceId: string,
  ): Promise<void> {
    try {
      await this.databaseService.db
        .update(serviceConnections)
        .set({
          status: "reconnect_required",
          updatedAt: sql`clock_timestamp()`,
        })
        .where(this.connectionOf(userId, serviceId));
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  private connectionOf(userId: string, serviceId: string) {
    return and(
      eq(serviceConnections.userId, userId),
      eq(serviceConnections.serviceId, serviceId),
    );
  }
}
