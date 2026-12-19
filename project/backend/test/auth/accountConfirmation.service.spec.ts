// Vérifie le contrat du service sans connexion PostgreSQL.
import "reflect-metadata";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it, mock } from "node:test";
import { HttpException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { SQL } from "drizzle-orm";
import { accountConfirmationTokens } from "../../db/schema";
import { AccountConfirmationService } from "../../src/auth/accountConfirmation.service";
import { AuthModule } from "../../src/auth/auth.module";
import { DatabaseService } from "../../src/database/database.service";

const USER_ID = "c0a8012e-7f3b-4c1e-9d2a-5b6e7f8a9b0c";
const DATABASE_TIME = new Date("2030-01-02T03:04:05.678Z");

describe("AccountConfirmationService", () => {
  it("partage l'écriture des empreintes et ne retourne rien si le renvoi est refusé", async () => {
    const returning = mock.fn(() => Promise.resolve([{ userId: USER_ID }]));
    const onConflictDoNothing = mock.fn<
      (options: unknown) => { returning: typeof returning }
    >(() => ({ returning }));
    const onConflictDoUpdate = mock.fn<
      (options: { target: unknown; set: unknown; setWhere: SQL }) => {
        returning: typeof returning;
      }
    >(() => ({ returning }));
    const values = mock.fn<
      (row: typeof accountConfirmationTokens.$inferInsert) => {
        onConflictDoUpdate: typeof onConflictDoUpdate;
        onConflictDoNothing: typeof onConflictDoNothing;
      }
    >(() => ({
      onConflictDoUpdate,
      onConflictDoNothing,
    }));
    const transaction = {
      select: () => ({
        from: () => ({
          where: () => ({ for: () => Promise.resolve([{ id: USER_ID }]) }),
        }),
      }),
      execute: () =>
        Promise.resolve({ rows: [{ issuedAtMs: DATABASE_TIME.getTime() }] }),
      insert: () => ({ values }),
    };
    const moduleRef = await Test.createTestingModule({ imports: [AuthModule] })
      .overrideProvider(DatabaseService)
      .useValue({
        db: {
          transaction: (run: (tx: typeof transaction) => Promise<unknown>) =>
            run(transaction),
        },
      })
      .compile();
    try {
      const service = moduleRef.get(AccountConfirmationService);
      const first = await service.issue(USER_ID);
      const second = await service.resend(USER_ID);
      assert.notEqual(first, second);

      for (const [index, token] of [first, second].entries()) {
        assert.ok(token);
        assert.match(token, /^[A-Za-z0-9_-]{43}$/);
        assert.equal(Buffer.from(token, "base64url").length, 32);
        const [row] = values.mock.calls[index].arguments;
        const expectedHash = createHash("sha256").update(token).digest("hex");
        assert.match(expectedHash, /^[0-9a-f]{64}$/);
        assert.deepEqual(row, {
          userId: USER_ID,
          tokenHash: expectedHash,
          createdAt: DATABASE_TIME,
          expiresAt: new Date("2030-01-03T03:04:05.678Z"),
        });
      }
      assert.deepEqual(onConflictDoNothing.mock.calls[0].arguments, [
        { target: accountConfirmationTokens.userId },
      ]);
      const [{ target, set, setWhere }] =
        onConflictDoUpdate.mock.calls[0].arguments;
      const [{ userId, ...expectedSet }] = values.mock.calls[1].arguments;
      assert.equal(userId, USER_ID);
      assert.equal(target, accountConfirmationTokens.userId);
      assert.deepEqual(set, expectedSet);
      assert.ok(setWhere instanceof SQL);
      returning.mock.mockImplementationOnce(() => Promise.resolve([]));
      assert.equal(await service.resend(USER_ID), null);
    } finally {
      await moduleRef.close();
    }
  });

  it("masque les erreurs techniques et leurs données sensibles", async () => {
    const marker = "jeton-factice-confidentiel";
    const database = {
      get db(): never {
        throw new Error(marker);
      },
    };
    const moduleRef = await Test.createTestingModule({ imports: [AuthModule] })
      .overrideProvider(DatabaseService)
      .useValue(database)
      .compile();
    try {
      const service = moduleRef.get(AccountConfirmationService);
      for (const operation of [
        () => service.issue(USER_ID),
        () => service.resend(USER_ID),
        () => service.confirm(marker),
      ]) {
        await assert.rejects(operation, (error: unknown) => {
          assert.ok(error instanceof HttpException);
          assert.equal(error.getStatus(), 500);
          assert.deepEqual(error.getResponse(), {
            code: "INTERNAL_ERROR",
            message: "Internal error",
          });
          assert.equal(error.cause, undefined);
          return true;
        });
      }
    } finally {
      await moduleRef.close();
    }
  });
});
