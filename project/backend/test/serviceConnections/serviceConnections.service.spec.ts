import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { InternalServerErrorException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { DrizzleQueryError, SQL } from "drizzle-orm";
import { serviceConnections } from "../../db/schema";
import { DatabaseService } from "../../src/database/database.service";
import { ServiceConnectionsModule } from "../../src/serviceConnections/serviceConnections.module";
import { ServiceConnectionsService } from "../../src/serviceConnections/serviceConnections.service";

type ReplaceInput = Parameters<ServiceConnectionsService["replace"]>[0];

const INPUT = {
  userId: "c0a8012e-7f3b-4c1e-9d2a-5b6e7f8a9b0c",
  serviceId: "discord",
  encryptedCredentials: { webhookUrlEncrypted: "chiffre-factice" },
  scopes: ["webhook.incoming"],
  status: "connected",
} satisfies ReplaceInput;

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
  const moduleRef = await Test.createTestingModule({
    imports: [ServiceConnectionsModule],
  })
    .overrideProvider(DatabaseService)
    .useValue({ db: { insert } })
    .compile();
  return {
    moduleRef,
    insert,
    values,
    onConflictDoUpdate,
    returning,
    service: moduleRef.get(ServiceConnectionsService),
  };
}

describe("ServiceConnectionsService.replace", () => {
  it("insère ou remplace toutes les valeurs en une écriture et ne retourne que l'identifiant", async (context) => {
    const {
      moduleRef,
      service,
      insert,
      values,
      onConflictDoUpdate,
      returning,
    } = await setup();
    context.after(() => moduleRef.close());

    assert.deepEqual(await service.replace(INPUT), { id: "uuid-factice" });
    const replacement = {
      accessTokenEncrypted: null,
      refreshTokenEncrypted: null,
      webhookUrlEncrypted: INPUT.encryptedCredentials.webhookUrlEncrypted,
      expiresAt: null,
      account: null,
      scopes: INPUT.scopes,
      status: INPUT.status,
    };
    assert.equal(insert.mock.callCount(), 1);
    assert.equal(insert.mock.calls[0].arguments[0], serviceConnections);
    assert.deepEqual(values.mock.calls[0].arguments[0], {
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

  it("expurge la requête et les credentials d'une erreur de persistance", async (context) => {
    const { moduleRef, service, returning } = await setup();
    context.after(() => moduleRef.close());
    const credential = INPUT.encryptedCredentials.webhookUrlEncrypted;
    returning.mock.mockImplementationOnce(() =>
      Promise.reject(
        new DrizzleQueryError(
          "INSERT INTO service_connections ...",
          [credential],
          new Error(credential),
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
      assert.equal(String(error).includes(credential), false);
      return true;
    });
  });
});
