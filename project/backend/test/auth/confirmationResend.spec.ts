import "reflect-metadata";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { BadRequestException, INestApplication, Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { AccountConfirmationService } from "../../src/auth/accountConfirmation.service";
import { AccountConfirmationEmailService } from "../../src/auth/accountConfirmationEmail.service";
import { ResendConfirmationDto } from "../../src/auth/dto/resendConfirmation.dto";
import { ApiValidationPipe } from "../../src/common/validation/apiValidation.pipe";
import { DatabaseService } from "../../src/database/database.service";

const RESEND_PATH = "/api/auth/confirm/resend";
const EMAIL = "alice@example.test";
const UNKNOWN_EMAIL = "unknown@example.test";
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

function signal() {
  let release: () => void = () => undefined;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}

describe("ResendConfirmationDto via le ValidationPipe", () => {
  const pipe = new ApiValidationPipe();
  const metadata = { type: "body", metatype: ResendConfirmationDto } as const;

  it("normalise l'email et refuse les autres types", async () => {
    const result: unknown = await pipe.transform(
      { email: "  Alice@EXAMPLE.TEST " },
      metadata,
    );
    assert.ok(result instanceof ResendConfirmationDto);
    assert.equal(result.email, EMAIL);
    for (const email of [null, 123, ["alice@example.test"], ""]) {
      await assert.rejects(
        pipe.transform({ email }, metadata),
        BadRequestException,
      );
    }
  });
});

describe("POST /api/auth/confirm/resend", () => {
  let app: INestApplication<App> | undefined;
  const find = mock.fn<() => Promise<{ id: string }[]>>(() =>
    Promise.resolve([{ id: "uuid-factice" }]),
  );
  const resend = mock.fn<AccountConfirmationService["resend"]>(() =>
    Promise.resolve("jeton-factice"),
  );
  const send = mock.fn<AccountConfirmationEmailService["send"]>(() =>
    Promise.resolve(),
  );

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({
        db: {
          select: () => ({ from: () => ({ where: () => ({ limit: find }) }) }),
        },
      })
      .overrideProvider(AccountConfirmationService)
      .useValue({ resend })
      .overrideProvider(AccountConfirmationEmailService)
      .useValue({ send })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
    for (const method of [find, resend, send]) {
      method.mock.resetCalls();
    }
  });

  function postResend() {
    assert.ok(app);
    return request(app.getHttpServer()).post(RESEND_PATH);
  }

  it("refuse les corps invalides et expurge les erreurs de parsing", async () => {
    for (const input of [
      {},
      { email: 123 },
      { email: "invalide" },
      { email: EMAIL, other: true },
    ]) {
      await postResend().send(input).expect(400).expect(VALIDATION_ERROR);
    }
    await postResend()
      .type("application/json")
      .send(`{"email":"${EMAIL}",}`)
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(find.mock.callCount(), 0);
  });

  it(
    "répond de la même façon sans attendre la recherche ni l'envoi",
    { timeout: 5_000 },
    async () => {
      const lookupStarted = signal();
      const allowLookup = signal();
      const sendStarted = signal();
      const allowSend = signal();
      const unknownChecked = signal();
      find.mock.mockImplementationOnce(async () => {
        lookupStarted.release();
        await allowLookup.ready;
        return [{ id: "uuid-factice" }];
      });
      find.mock.mockImplementationOnce(() => {
        unknownChecked.release();
        return Promise.resolve([]);
      }, 1);
      send.mock.mockImplementationOnce(() => {
        sendStarted.release();
        return allowSend.ready;
      });

      try {
        await postResend()
          .send({ email: " Alice@EXAMPLE.TEST " })
          .expect(202)
          .expect("");
        await lookupStarted.ready;
        allowLookup.release();
        await sendStarted.ready;
        await postResend()
          .send({ email: UNKNOWN_EMAIL })
          .expect(202)
          .expect("");
        assert.equal(find.mock.callCount(), 1);
        allowSend.release();
        await unknownChecked.ready;
        assert.deepEqual(
          send.mock.calls.map(({ arguments: args }) => args),
          [[EMAIL, "jeton-factice"]],
        );
      } finally {
        allowLookup.release();
        allowSend.release();
      }
    },
  );

  it(
    "compte la demande en cours dans la capacité et rejette la saturation sans regarder l'adresse",
    { timeout: 5_000 },
    async () => {
      const started = signal();
      const allowSend = signal();
      send.mock.mockImplementationOnce(() => {
        started.release();
        return allowSend.ready;
      });
      try {
        await postResend().send({ email: EMAIL }).expect(202).expect("");
        await started.ready;
        for (let index = 0; index < 31; index += 1) {
          await postResend().send({ email: EMAIL }).expect(202).expect("");
        }
        for (const email of [EMAIL, UNKNOWN_EMAIL]) {
          await postResend().send({ email }).expect(500).expect(INTERNAL_ERROR);
        }
        assert.equal(find.mock.callCount(), 1);
      } finally {
        allowSend.release();
      }
    },
  );

  it(
    "expurge les échecs asynchrones et poursuit après une erreur de recherche, d'émission ou d'envoi",
    { timeout: 5_000 },
    async (context) => {
      const completed = signal();
      const warn = context.mock.method(
        Logger.prototype,
        "warn",
        () => undefined,
      );
      const failure = new Error(`${EMAIL} jeton-factice`);
      find.mock.mockImplementationOnce(() => Promise.reject(failure));
      resend.mock.mockImplementationOnce(() => Promise.reject(failure));
      send.mock.mockImplementationOnce(() => Promise.reject(failure));
      send.mock.mockImplementationOnce(() => {
        completed.release();
        return Promise.resolve();
      }, 1);
      for (let index = 0; index < 4; index += 1) {
        await postResend().send({ email: EMAIL }).expect(202).expect("");
      }
      await completed.ready;
      assert.deepEqual(
        warn.mock.calls.map(({ arguments: args }) => args),
        [
          ["Impossible de traiter une demande de renvoi de confirmation."],
          ["Impossible de traiter une demande de renvoi de confirmation."],
          ["Impossible de traiter une demande de renvoi de confirmation."],
        ],
      );
    },
  );
});
