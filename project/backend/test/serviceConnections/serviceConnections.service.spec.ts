import "reflect-metadata";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it, mock } from "node:test";
import { InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { DrizzleQueryError, eq, SQL } from "drizzle-orm";
import { serviceConnections } from "../../db/schema";
import {
  CredentialDecryptionError,
  CredentialEncryptionService,
} from "../../src/credentialEncryption/credentialEncryption.service";
import { DatabaseService } from "../../src/database/database.service";
import { ServiceConnectionsModule } from "../../src/serviceConnections/serviceConnections.module";
import { ServiceConnectionsService } from "../../src/serviceConnections/serviceConnections.service";

type ReplaceInput = Parameters<ServiceConnectionsService["replace"]>[0];
type StoredRow = Pick<
  typeof serviceConnections.$inferSelect,
  | "status"
  | "accessTokenEncrypted"
  | "refreshTokenEncrypted"
  | "webhookUrlEncrypted"
>;

const WEBHOOK = "https://discord.example.test/api/webhooks/1/jeton-factice";
const INPUT = {
  userId: "c0a8012e-7f3b-4c1e-9d2a-5b6e7f8a9b0c",
  serviceId: "discord",
  credentials: { webhookUrl: WEBHOOK },
  scopes: ["webhook.incoming"],
  status: "connected",
} satisfies ReplaceInput;
const CONFIG = new ConfigService({
  TOKEN_ENCRYPTION_KEYS: `k1:${randomBytes(32).toString("base64url")}`,
  TOKEN_ENCRYPTION_ACTIVE_KEY: "k1",
});

async function setup() {
  const returning = mock.fn<(projection: unknown) => Promise<{ id: string }[]>>(
    () => Promise.resolve([{ id: "uuid-factice" }]),
  );
  const onConflictDoUpdate = mock.fn<
    (options: { target: unknown; set: unknown }) => {
      returning: typeof returning;
    }
  >(() => ({ returning }));
  const values = mock.fn<
    (row: typeof serviceConnections.$inferInsert) => {
      onConflictDoUpdate: typeof onConflictDoUpdate;
    }
  >(() => ({ onConflictDoUpdate }));
  const insert = mock.fn<
    (table: typeof serviceConnections) => { values: typeof values }
  >(() => ({ values }));
  const selectWhere = mock.fn<(condition: unknown) => Promise<StoredRow[]>>(
    () => Promise.resolve([]),
  );
  const select = mock.fn(() => ({
    from: () => ({ where: selectWhere }),
  }));
  const updateWhere = mock.fn<(condition: unknown) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const set = mock.fn<(values: unknown) => { where: typeof updateWhere }>(
    () => ({ where: updateWhere }),
  );
  const update = mock.fn(() => ({ set }));
  const moduleRef = await Test.createTestingModule({
    imports: [ServiceConnectionsModule],
  })
    .overrideProvider(DatabaseService)
    .useValue({ db: { insert, select, update } })
    .overrideProvider(ConfigService)
    .useValue(CONFIG)
    .compile();
  return {
    moduleRef,
    insert,
    values,
    onConflictDoUpdate,
    returning,
    select,
    selectWhere,
    set,
    service: moduleRef.get(ServiceConnectionsService),
    encryption: moduleRef.get(CredentialEncryptionService),
  };
}

describe("ServiceConnectionsService.replace", () => {
  it("chiffre les credentials et remplace toutes les valeurs en une écriture", async (context) => {
    const {
      moduleRef,
      service,
      encryption,
      insert,
      values,
      onConflictDoUpdate,
      returning,
    } = await setup();
    context.after(() => moduleRef.close());

    assert.deepEqual(await service.replace(INPUT), { id: "uuid-factice" });
    assert.equal(insert.mock.callCount(), 1);
    assert.equal(insert.mock.calls[0].arguments[0], serviceConnections);
    const row = values.mock.calls[0].arguments[0];
    const { webhookUrlEncrypted } = row;
    assert.ok(typeof webhookUrlEncrypted === "string");
    assert.match(webhookUrlEncrypted, /^v1:k1:/);
    assert.equal(JSON.stringify(row).includes(WEBHOOK), false);
    assert.equal(
      encryption.decrypt(webhookUrlEncrypted, {
        userId: INPUT.userId,
        serviceId: INPUT.serviceId,
        field: "webhookUrl",
      }),
      WEBHOOK,
    );
    const replacement = {
      accessTokenEncrypted: null,
      refreshTokenEncrypted: null,
      webhookUrlEncrypted,
      expiresAt: null,
      account: null,
      scopes: INPUT.scopes,
      status: INPUT.status,
    };
    assert.deepEqual(row, {
      userId: INPUT.userId,
      serviceId: INPUT.serviceId,
      ...replacement,
    });
    assert.equal(onConflictDoUpdate.mock.callCount(), 1);
    const [{ target, set }] = onConflictDoUpdate.mock.calls[0].arguments;
    assert.deepEqual(target, [
      serviceConnections.userId,
      serviceConnections.serviceId,
    ]);
    assert.ok(typeof set === "object" && set !== null && "updatedAt" in set);
    const { updatedAt, ...fields } = set;
    assert.ok(updatedAt instanceof SQL);
    assert.deepEqual(fields, replacement);
    assert.deepEqual(
      returning.mock.calls.map(({ arguments: args }) => args),
      [[{ id: serviceConnections.id }]],
    );
  });

  it("n'écrit rien pour un credential vide", async (context) => {
    const { moduleRef, service, values } = await setup();
    context.after(() => moduleRef.close());

    await service.replace({
      ...INPUT,
      credentials: { accessToken: "", refreshToken: null },
      status: "reconnect_required",
    });
    const row = values.mock.calls[0].arguments[0];
    assert.equal(row.accessTokenEncrypted, null);
    assert.equal(row.refreshTokenEncrypted, null);
    assert.equal(row.webhookUrlEncrypted, null);
  });

  it("expurge la requête et les credentials d'une erreur de persistance", async (context) => {
    const { moduleRef, service, returning } = await setup();
    context.after(() => moduleRef.close());
    returning.mock.mockImplementationOnce(() =>
      Promise.reject(
        new DrizzleQueryError(
          "INSERT INTO service_connections ...",
          [WEBHOOK],
          new Error(WEBHOOK),
        ),
      ),
    );

    await assert.rejects(service.replace(INPUT), (error: unknown) => {
      assert.ok(error instanceof InternalServerErrorException);
      assert.deepEqual(error.getResponse(), {
        code: "INTERNAL_ERROR",
        message: "Internal error",
      });
      assert.equal(error.cause, undefined);
      assert.equal(String(error).includes(WEBHOOK), false);
      return true;
    });
  });

  it("ne touche pas à la base si la clé de chiffrement manque", async (context) => {
    const { moduleRef, insert } = await setup();
    context.after(() => moduleRef.close());
    const missingKey = new ServiceConnectionsService(
      moduleRef.get(DatabaseService),
      new CredentialEncryptionService(new ConfigService({})),
    );

    await assert.rejects(
      missingKey.replace(INPUT),
      InternalServerErrorException,
    );
    assert.equal(insert.mock.callCount(), 0);
  });
});

describe("ServiceConnectionsService.listByUser", () => {
  it("sélectionne uniquement les trois champs du compte en une requête", async (context) => {
    const { moduleRef, service, select, selectWhere, encryption, set } =
      await setup();
    context.after(() => moduleRef.close());
    const decrypt = context.mock.method(encryption, "decrypt");

    assert.deepEqual(await service.listByUser(INPUT.userId), []);
    assert.equal(select.mock.callCount(), 1);
    assert.deepEqual(select.mock.calls[0].arguments, [
      {
        serviceId: serviceConnections.serviceId,
        status: serviceConnections.status,
        account: serviceConnections.account,
      },
    ]);
    assert.equal(selectWhere.mock.callCount(), 1);
    assert.deepEqual(
      selectWhere.mock.calls[0].arguments[0],
      eq(serviceConnections.userId, INPUT.userId),
    );
    assert.equal(decrypt.mock.callCount(), 0);
    assert.equal(set.mock.callCount(), 0);
  });

  it("expurge la requête et ses paramètres en cas d'échec de lecture", async (context) => {
    const { moduleRef, service, selectWhere } = await setup();
    context.after(() => moduleRef.close());
    const query =
      "SELECT service_id FROM service_connections WHERE user_id = $1";
    selectWhere.mock.mockImplementationOnce(() =>
      Promise.reject(
        new DrizzleQueryError(query, [INPUT.userId], new Error(WEBHOOK)),
      ),
    );

    await assert.rejects(service.listByUser(INPUT.userId), (error: unknown) => {
      assert.ok(error instanceof InternalServerErrorException);
      assert.deepEqual(error.getResponse(), {
        code: "INTERNAL_ERROR",
        message: "Internal error",
      });
      assert.equal(error.cause, undefined);
      for (const detail of [query, INPUT.userId, WEBHOOK]) {
        assert.equal(String(error).includes(detail), false);
      }
      return true;
    });
  });
});

describe("ServiceConnectionsService.list", () => {
  it("ignore les lignes hors catalogue et les connexions inutiles", async (context) => {
    const { moduleRef, service } = await setup();
    context.after(() => moduleRef.close());
    const read = context.mock.method(service, "listByUser", () =>
      Promise.resolve([
        { serviceId: "ancien", status: "connected", account: "Ancien compte" },
        { serviceId: "nasa", status: "connected", account: "Compte de test" },
        {
          serviceId: "weather",
          status: "reconnect_required",
          account: "Ancien compte",
        },
        { serviceId: "github", status: "connected", account: null },
      ]),
    );

    const rows = await service.list(INPUT.userId);
    assert.equal(read.mock.callCount(), 1);
    assert.deepEqual(read.mock.calls[0].arguments, [INPUT.userId]);
    assert.equal(
      rows.some(({ serviceId }) => serviceId === "ancien"),
      false,
    );
    for (const id of ["nasa", "weather"]) {
      assert.deepEqual(
        rows.find(({ serviceId }) => serviceId === id),
        { serviceId: id, status: "not_required", account: null },
      );
    }
    assert.deepEqual(
      rows.find(({ serviceId }) => serviceId === "github"),
      {
        serviceId: "github",
        status: "connected",
        account: null,
      },
    );
  });
});

describe("ServiceConnectionsService.find", () => {
  function storedRow(encryption: CredentialEncryptionService): StoredRow {
    return {
      status: "connected",
      accessTokenEncrypted: null,
      refreshTokenEncrypted: null,
      webhookUrlEncrypted: encryption.encrypt(WEBHOOK, {
        userId: INPUT.userId,
        serviceId: INPUT.serviceId,
        field: "webhookUrl",
      }),
    };
  }

  it("renvoie null sans connexion", async (context) => {
    const { moduleRef, service } = await setup();
    context.after(() => moduleRef.close());

    assert.equal(await service.find(INPUT.userId, INPUT.serviceId), null);
  });

  it("déchiffre les credentials stockés", async (context) => {
    const { moduleRef, service, encryption, selectWhere } = await setup();
    context.after(() => moduleRef.close());
    const row = storedRow(encryption);
    selectWhere.mock.mockImplementationOnce(() => Promise.resolve([row]));

    assert.deepEqual(await service.find(INPUT.userId, INPUT.serviceId), {
      status: "connected",
      credentials: {
        accessToken: null,
        refreshToken: null,
        webhookUrl: WEBHOOK,
      },
    });
  });

  it("refuse un credential altéré et demande une reconnexion", async (context) => {
    const { moduleRef, service, encryption, selectWhere, set } = await setup();
    context.after(() => moduleRef.close());
    const row = storedRow(encryption);
    const parts = (row.webhookUrlEncrypted ?? "").split(":");
    const ciphertext = Buffer.from(parts[3], "base64url");
    ciphertext[0] ^= 1;
    parts[3] = ciphertext.toString("base64url");
    selectWhere.mock.mockImplementationOnce(() =>
      Promise.resolve([{ ...row, webhookUrlEncrypted: parts.join(":") }]),
    );

    await assert.rejects(
      service.find(INPUT.userId, INPUT.serviceId),
      (error: unknown) => {
        assert.ok(error instanceof CredentialDecryptionError);
        assert.equal(String(error).includes(WEBHOOK), false);
        return true;
      },
    );
    assert.equal(set.mock.callCount(), 1);
    const [values] = set.mock.calls[0].arguments;
    assert.ok(typeof values === "object" && values !== null);
    assert.ok("status" in values && "updatedAt" in values);
    assert.equal(values.status, "reconnect_required");
    assert.ok(values.updatedAt instanceof SQL);
  });

  it("refuse un chiffré recopié depuis un autre utilisateur", async (context) => {
    const { moduleRef, service, encryption, selectWhere, set } = await setup();
    context.after(() => moduleRef.close());
    const row = storedRow(encryption);
    selectWhere.mock.mockImplementationOnce(() => Promise.resolve([row]));

    await assert.rejects(
      service.find("00000000-0000-0000-0000-000000000000", INPUT.serviceId),
      CredentialDecryptionError,
    );
    assert.equal(set.mock.callCount(), 1);
  });
});
