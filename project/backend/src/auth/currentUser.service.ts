import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { externalIdentities, users } from "../../db/schema";
import { DatabaseService } from "../database/database.service";
import { CurrentUserDto } from "./dto/session.dto";

const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

@Injectable()
export class CurrentUserService {
  constructor(private readonly database: DatabaseService) {}

  /** Limite le profil aux données publiques et aux noms des fournisseurs liés. */
  async load(
    id: string,
    database: Pick<DatabaseService["db"], "select"> = this.database.db,
  ): Promise<CurrentUserDto> {
    try {
      const rows = await database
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
