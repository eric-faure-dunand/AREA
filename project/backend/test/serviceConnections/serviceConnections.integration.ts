// Vérifie le remplacement réel des connexions sur un PostgreSQL temporaire.
import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { serviceConnections, users } from "../../db/schema";
import { DatabaseService } from "../../src/database/database.service";
import { ServiceConnectionsModule } from "../../src/serviceConnections/serviceConnections.module";
import { ServiceConnectionsService } from "../../src/serviceConnections/serviceConnections.service";

type ReplaceInput = Parameters<ServiceConnectionsService["replace"]>[0];

function connection(userId: string, serviceId = "google"): ReplaceInput {
  return {
    userId,
    serviceId,
    encryptedCredentials: {
      accessTokenEncrypted: "acces-chiffre-factice",
      refreshTokenEncrypted: "rafraichissement-chiffre-factice",
      webhookUrlEncrypted: "webhook-chiffre-factice",
    },
    scopes: ["portee-factice"],
    expiresAt: new Date("2030-01-02T03:04:05.678Z"),
    status: "connected",
    account: "Compte de test",
  };
}

describe("Remplacement des connexions aux services sur PostgreSQL", () => {
  let moduleRef: TestingModule | undefined;
  let database: DatabaseService;
  let service: ServiceConnectionsService;

  before(async () => {
    const socket = process.env.AREA_TEST_POSTGRES_SOCKET;
    assert.ok(socket, "Lancer cette suite avec test/db/testPostgres.sh");
    const url = new URL("postgresql://area_test@localhost:5432/postgres");
    url.searchParams.set("host", socket);
    const adminPool = new Pool({ connectionString: url.href });
    try {
      await adminPool.query("CREATE DATABASE service_connections_test");
    } finally {
      await adminPool.end();
    }

    url.pathname = "/service_connections_test";
    moduleRef = await Test.createTestingModule({
      imports: [ServiceConnectionsModule],
    })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ DATABASE_URL: url.href }))
      .compile();
    database = moduleRef.get(DatabaseService);
    service = moduleRef.get(ServiceConnectionsService);
    await migrate(database.db, { migrationsFolder: "db/migrations" });
  });

  after(async () => {
    await moduleRef?.close();
  });

  async function createUser(username: string): Promise<string> {
    const [user] = await database.db
      .insert(users)
      .values({ username, email: `${username}@example.test` })
      .returning({ id: users.id });
    return user.id;
  }

  async function findConnection(userId: string, serviceId = "google") {
    const rows = await database.db
      .select()
      .from(serviceConnections)
      .where(
        and(
          eq(serviceConnections.userId, userId),
          eq(serviceConnections.serviceId, serviceId),
        ),
      );
    assert.equal(rows.length, 1);
    return rows[0];
  }

  it("crée la connexion, conserve son identité et efface les anciennes valeurs optionnelles", async () => {
    const userId = await createUser("reconnexion");
    const input = connection(userId);
    const first = await service.replace(input);
    const initial = await findConnection(userId);
    assert.deepEqual(first, { id: initial.id });
    assert.deepEqual(initial, {
      id: first.id,
      userId,
      serviceId: input.serviceId,
      ...input.encryptedCredentials,
      scopes: input.scopes,
      expiresAt: input.expiresAt,
      status: input.status,
      account: input.account,
      createdAt: initial.createdAt,
      updatedAt: initial.createdAt,
    });

    const previousTimestamp = new Date("2020-01-01T00:00:00.000Z");
    await database.db
      .update(serviceConnections)
      .set({ createdAt: previousTimestamp, updatedAt: previousTimestamp })
      .where(eq(serviceConnections.id, first.id));
    const second = await service.replace({
      userId,
      serviceId: input.serviceId,
      encryptedCredentials: {},
      scopes: [],
      status: "reconnect_required",
    });
    const stored = await findConnection(userId);
    assert.deepEqual(second, first);
    assert.deepEqual(stored, {
      ...initial,
      status: "reconnect_required",
      accessTokenEncrypted: null,
      refreshTokenEncrypted: null,
      webhookUrlEncrypted: null,
      account: null,
      expiresAt: null,
      scopes: [],
      createdAt: previousTimestamp,
      updatedAt: stored.updatedAt,
    });
    assert.ok(stored.updatedAt > previousTimestamp);
  });

  it("laisse les contraintes refuser un compte orphelin et un remplacement sans credential", async () => {
    const userId = await createUser("contraintes");
    await service.replace(connection(userId));
    const initial = await findConnection(userId);
    const orphan = "00000000-0000-0000-0000-000000000000";
    for (const input of [
      connection(orphan),
      {
        ...connection(userId),
        encryptedCredentials: { accessTokenEncrypted: "" },
      },
    ]) {
      await assert.rejects(service.replace(input), (error: unknown) => {
        assert.ok(error instanceof InternalServerErrorException);
        assert.deepEqual(error.getResponse(), {
          code: "INTERNAL_ERROR",
          message: "Internal error",
        });
        assert.equal(error.cause, undefined);
        return true;
      });
    }
    assert.deepEqual(await findConnection(userId), initial);
  });

  it("écrit une seule ligne cohérente en cas de connexions concurrentes", async () => {
    const userId = await createUser("concurrence");
    const inputs = [
      {
        ...connection(userId),
        account: "Premier compte",
        scopes: ["premiere-portee"],
        encryptedCredentials: {
          accessTokenEncrypted: "premier-chiffre-factice",
        },
      },
      {
        ...connection(userId),
        account: "Second compte",
        scopes: ["seconde-portee"],
        encryptedCredentials: {
          accessTokenEncrypted: "second-chiffre-factice",
        },
      },
    ];
    const storedIds = await Promise.all(
      inputs.map((input) => service.replace(input)),
    );
    const stored = await findConnection(userId);
    assert.deepEqual(storedIds, [{ id: stored.id }, { id: stored.id }]);
    const winner = inputs.find((input) => input.account === stored.account);
    assert.ok(winner);
    assert.deepEqual(stored.scopes, winner.scopes);
    assert.equal(
      stored.accessTokenEncrypted,
      winner.encryptedCredentials.accessTokenEncrypted,
    );
  });

  it("ne touche ni aux autres services de l'utilisateur ni aux autres utilisateurs", async () => {
    const first = await createUser("isolation-premier");
    const second = await createUser("isolation-second");
    await service.replace(connection(first));
    await service.replace(connection(first, "discord"));
    await service.replace(connection(second));
    const discord = await findConnection(first, "discord");
    const otherAccount = await findConnection(second);

    await service.replace({
      ...connection(first),
      account: "Autre compte de test",
    });
    assert.equal((await findConnection(first)).account, "Autre compte de test");
    assert.deepEqual(await findConnection(first, "discord"), discord);
    assert.deepEqual(await findConnection(second), otherAccount);
  });
});
