import "reflect-metadata";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { serviceConnections, users } from "../../db/schema";
import {
  CredentialDecryptionError,
  CredentialEncryptionService,
} from "../../src/credentialEncryption/credentialEncryption.service";
import { DatabaseService } from "../../src/database/database.service";
import { ServiceConnectionsModule } from "../../src/serviceConnections/serviceConnections.module";
import { ServiceConnectionsService } from "../../src/serviceConnections/serviceConnections.service";

const FIRST_KEY = `k1:${randomBytes(32).toString("base64url")}`;
const SECOND_KEY = `k2:${randomBytes(32).toString("base64url")}`;

type ReplaceInput = Parameters<ServiceConnectionsService["replace"]>[0];

function connection(userId: string, serviceId = "google"): ReplaceInput {
  return {
    userId,
    serviceId,
    credentials: {
      accessToken: "acces-en-clair-factice",
      refreshToken: "rafraichissement-en-clair-factice",
      webhookUrl: "https://webhook.example.test/en-clair-factice",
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
      .useValue(
        new ConfigService({
          DATABASE_URL: url.href,
          TOKEN_ENCRYPTION_KEYS: FIRST_KEY,
          TOKEN_ENCRYPTION_ACTIVE_KEY: "k1",
        }),
      )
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
    const { accessTokenEncrypted, refreshTokenEncrypted, webhookUrlEncrypted } =
      initial;
    for (const stored of [
      accessTokenEncrypted,
      refreshTokenEncrypted,
      webhookUrlEncrypted,
    ]) {
      assert.match(stored ?? "", /^v1:k1:/);
    }
    assert.deepEqual(await service.find(userId, input.serviceId), {
      status: "connected",
      credentials: input.credentials,
    });
    assert.deepEqual(initial, {
      id: first.id,
      userId,
      serviceId: input.serviceId,
      accessTokenEncrypted,
      refreshTokenEncrypted,
      webhookUrlEncrypted,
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
      credentials: {},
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

  it("PostgreSQL refuse un compte inexistant ou un remplacement sans credential", async () => {
    const userId = await createUser("contraintes");
    await service.replace(connection(userId));
    const initial = await findConnection(userId);
    const orphan = "00000000-0000-0000-0000-000000000000";
    for (const input of [
      connection(orphan),
      {
        ...connection(userId),
        credentials: { accessToken: "" },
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
        credentials: { accessToken: "premier-en-clair-factice" },
      },
      {
        ...connection(userId),
        account: "Second compte",
        scopes: ["seconde-portee"],
        credentials: { accessToken: "second-en-clair-factice" },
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
    const found = await service.find(userId, "google");
    assert.equal(
      found?.credentials.accessToken,
      winner.credentials.accessToken,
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

  it("liste les statuts et libellés du seul utilisateur demandé sans clé de chiffrement", async () => {
    const first = await createUser("liste-premier");
    const second = await createUser("liste-second");
    const empty = await createUser("liste-vide");
    await service.replace(connection(first));
    await service.replace({
      ...connection(first, "discord"),
      status: "reconnect_required",
      account: null,
    });
    await service.replace({
      ...connection(second),
      account: "Autre compte",
    });
    const withoutKey = new ServiceConnectionsService(
      database,
      new CredentialEncryptionService(
        new ConfigService({
          TOKEN_ENCRYPTION_KEYS: "",
          TOKEN_ENCRYPTION_ACTIVE_KEY: "",
        }),
      ),
    );

    const rows = await withoutKey.listByUser(first);
    assert.deepEqual(
      rows.sort((a, b) => a.serviceId.localeCompare(b.serviceId)),
      [
        { serviceId: "discord", status: "reconnect_required", account: null },
        { serviceId: "google", status: "connected", account: "Compte de test" },
      ],
    );
    assert.deepEqual(await withoutKey.listByUser(second), [
      { serviceId: "google", status: "connected", account: "Autre compte" },
    ]);
    assert.deepEqual(await withoutKey.listByUser(empty), []);
    assert.equal((await findConnection(first)).status, "connected");
    assert.equal(
      (await findConnection(first, "discord")).status,
      "reconnect_required",
    );
  });

  it("ne laisse aucun credential en clair dans la table", async () => {
    const userId = await createUser("lecture-du-dump");
    const input = connection(userId);
    await service.replace(input);
    const dump = JSON.stringify(
      await database.db.execute("SELECT * FROM service_connections"),
    );
    assert.ok(dump.includes(userId));
    assert.match(dump, /v1:k1:/);
    for (const secret of Object.values(input.credentials)) {
      assert.ok(secret);
      assert.equal(dump.includes(secret), false);
    }
  });

  it("refuse un credential altéré en base et demande une reconnexion", async () => {
    const userId = await createUser("alteration");
    await service.replace(connection(userId));
    const { accessTokenEncrypted } = await findConnection(userId);
    const parts = (accessTokenEncrypted ?? "").split(":");
    const ciphertext = Buffer.from(parts[3], "base64url");
    ciphertext[0] ^= 1;
    parts[3] = ciphertext.toString("base64url");
    await database.db
      .update(serviceConnections)
      .set({ accessTokenEncrypted: parts.join(":") })
      .where(eq(serviceConnections.userId, userId));

    await assert.rejects(
      service.find(userId, "google"),
      CredentialDecryptionError,
    );
    assert.equal((await findConnection(userId)).status, "reconnect_required");
  });

  function serviceWithKeys(keys: string, activeKey: string) {
    return new ServiceConnectionsService(
      database,
      new CredentialEncryptionService(
        new ConfigService({
          TOKEN_ENCRYPTION_KEYS: keys,
          TOKEN_ENCRYPTION_ACTIVE_KEY: activeKey,
        }),
      ),
    );
  }

  it("rechiffre avec la clé active, puis se passe de l'ancienne clé", async () => {
    await database.db.delete(serviceConnections);
    const userId = await createUser("rotation");
    const old = connection(userId);
    const recent = connection(userId, "discord");
    const rotating = serviceWithKeys(`${SECOND_KEY},${FIRST_KEY}`, "k2");
    await service.replace(old);
    await rotating.replace(recent);
    const oldRow = await findConnection(userId);
    const recentRow = await findConnection(userId, "discord");

    assert.deepEqual(await rotating.reencryptAll(), {
      reencrypted: 1,
      upToDate: 1,
      unreadable: 0,
    });
    const rotatedRow = await findConnection(userId);
    assert.match(rotatedRow.accessTokenEncrypted ?? "", /^v1:k2:/);
    assert.match(rotatedRow.refreshTokenEncrypted ?? "", /^v1:k2:/);
    assert.match(rotatedRow.webhookUrlEncrypted ?? "", /^v1:k2:/);
    assert.deepEqual(
      {
        ...rotatedRow,
        accessTokenEncrypted: oldRow.accessTokenEncrypted,
        refreshTokenEncrypted: oldRow.refreshTokenEncrypted,
        webhookUrlEncrypted: oldRow.webhookUrlEncrypted,
      },
      oldRow,
    );
    assert.deepEqual(await findConnection(userId, "discord"), recentRow);

    const withoutOldKey = serviceWithKeys(SECOND_KEY, "k2");
    assert.deepEqual(
      (await withoutOldKey.find(userId, "google"))?.credentials,
      old.credentials,
    );
    assert.deepEqual(await rotating.reencryptAll(), {
      reencrypted: 0,
      upToDate: 2,
      unreadable: 0,
    });
  });

  it("signale les credentials illisibles sans les modifier", async () => {
    await database.db.delete(serviceConnections);
    const userId = await createUser("rotation-sans-ancienne-cle");
    await service.replace(connection(userId));
    const before = await findConnection(userId);

    assert.deepEqual(await serviceWithKeys(SECOND_KEY, "k2").reencryptAll(), {
      reencrypted: 0,
      upToDate: 0,
      unreadable: 1,
    });
    assert.deepEqual(await findConnection(userId), before);
    await assert.rejects(
      serviceWithKeys(SECOND_KEY, "k3").reencryptAll(),
      InternalServerErrorException,
    );
  });
});
