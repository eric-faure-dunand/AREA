import { Injectable, Logger, OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../db/schema";

const CONNECTION_TIMEOUT_MS = 5_000;

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool?: Pool;
  private readonly database?: NodePgDatabase<typeof schema>;

  constructor(config: ConfigService) {
    const databaseUrl = config.get<string>("DATABASE_URL")?.trim();
    if (!databaseUrl) {
      return;
    }

    this.validateDatabaseUrl(databaseUrl);
    this.pool = new Pool({
      connectionString: databaseUrl,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    });
    this.pool.on("error", () => {
      this.logger.warn("Une connexion PostgreSQL inactive a été interrompue.");
    });
    this.database = drizzle(this.pool, { schema });
  }

  get db(): NodePgDatabase<typeof schema> {
    if (!this.database) {
      throw new Error("PostgreSQL is not configured");
    }
    return this.database;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool?.end();
  }

  private validateDatabaseUrl(databaseUrl: string): void {
    try {
      const url = new URL(databaseUrl);
      decodeURI(databaseUrl);
      if (
        (url.protocol === "postgresql:" || url.protocol === "postgres:") &&
        url.hostname &&
        url.pathname.length > 1
      ) {
        return;
      }
    } catch {
      // L'erreur du parseur peut contenir la chaîne de connexion.
    }
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL");
  }
}
