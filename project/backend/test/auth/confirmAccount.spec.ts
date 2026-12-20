import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { BadRequestException, INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { AccountConfirmationService } from "../../src/auth/accountConfirmation.service";
import { ConfirmAccountDto } from "../../src/auth/dto/confirmAccount.dto";
import { ApiValidationPipe } from "../../src/common/validation/apiValidation.pipe";

const CONFIRM_PATH = "/api/auth/confirm";
const TOKEN = "  Jeton+factice/é=  ";
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const INVALID_INPUTS = [
  {},
  { token: "" },
  { token: null },
  { token: 123 },
  { token: true },
  { token: [TOKEN] },
  { token: { value: TOKEN } },
  { token: TOKEN, confirmed: true },
];

describe("ConfirmAccountDto via le ValidationPipe", () => {
  const pipe = new ApiValidationPipe();
  const metadata = { type: "body", metatype: ConfirmAccountDto } as const;

  it("conserve chaque caractère du jeton", async () => {
    const result: unknown = await pipe.transform({ token: TOKEN }, metadata);
    assert.ok(result instanceof ConfirmAccountDto);
    assert.equal(result.token, TOKEN);
  });

  it("refuse les champs manquants, vides, mal typés ou inconnus", async () => {
    for (const input of INVALID_INPUTS) {
      await assert.rejects(
        pipe.transform(input, metadata),
        (error: unknown) => {
          assert.ok(error instanceof BadRequestException);
          assert.deepEqual(error.getResponse(), VALIDATION_ERROR);
          return true;
        },
      );
    }
  });
});

describe("POST /api/auth/confirm", () => {
  let app: INestApplication<App> | undefined;
  const confirm = mock.fn<AccountConfirmationService["confirm"]>(() =>
    Promise.resolve(),
  );

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AccountConfirmationService)
      .useValue({ confirm })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app?.close();
  });

  beforeEach(() => {
    confirm.mock.resetCalls();
  });

  function postConfirmation() {
    assert.ok(app);
    return request(app.getHttpServer()).post(CONFIRM_PATH);
  }

  it("transmet le jeton intact au service et renvoie 204 sans corps", async () => {
    await postConfirmation().send({ token: TOKEN }).expect(204).expect("");
    assert.equal(confirm.mock.callCount(), 1);
    assert.deepEqual(confirm.mock.calls[0].arguments, [TOKEN]);
  });

  it("rejette les corps invalides avant d'appeler le service", async () => {
    for (const input of [...INVALID_INPUTS, [], [{ token: TOKEN }]]) {
      await postConfirmation().send(input).expect(400).expect(VALIDATION_ERROR);
    }
    await postConfirmation().expect(400).expect(VALIDATION_ERROR);
    assert.equal(confirm.mock.callCount(), 0);
  });

  it("renvoie une erreur expurgée pour le JSON mal formé ou primitif", async () => {
    for (const body of [
      `{"token":"${TOKEN}",}`,
      JSON.stringify(TOKEN),
      "null",
    ]) {
      await postConfirmation()
        .type("application/json")
        .send(body)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    assert.equal(confirm.mock.callCount(), 0);
  });
});
