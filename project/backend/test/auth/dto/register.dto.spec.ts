// Vérifie le DTO avec le pipe de production et le passage réel par HTTP.
import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
  BadRequestException,
  Body,
  Controller,
  INestApplication,
  Post,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../../src/app.module";
import { RegisterDto } from "../../../src/auth/dto/register.dto";
import { Public } from "../../../src/common/auth/sessionPolicy.decorator";
import { ApiValidationPipe } from "../../../src/common/validation/apiValidation.pipe";

const VALID_INPUT = {
  email: "  Alice@EXAMPLE.TEST ",
  username: "  AliceDev  ",
  password: "  Mot de Passe É\u{1F510}  ",
  locale: "fr",
};
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};

describe("RegisterDto via le ValidationPipe", () => {
  const pipe = new ApiValidationPipe();

  function validate(input: Record<string, unknown>): Promise<unknown> {
    return pipe.transform(input, { type: "body", metatype: RegisterDto });
  }

  async function expectInvalid(input: Record<string, unknown>): Promise<void> {
    await assert.rejects(validate(input), (error: unknown) => {
      assert.ok(error instanceof BadRequestException);
      assert.equal(error.getStatus(), 400);
      assert.deepEqual(error.getResponse(), VALIDATION_ERROR);
      return true;
    });
  }

  it("normalise l'email et le nom d'utilisateur en conservant le mot de passe", async () => {
    const result = await validate(VALID_INPUT);
    assert.ok(result instanceof RegisterDto);
    assert.equal(result.email, "alice@example.test");
    assert.equal(result.username, "AliceDev");
    assert.equal(result.password, VALID_INPUT.password);
    assert.equal(result.locale, "fr");
  });

  it("accepte une préférence en anglais", async () => {
    const result = await validate({ ...VALID_INPUT, locale: "en" });
    assert.ok(result instanceof RegisterDto);
    assert.equal(result.locale, "en");
  });

  it("valide les limites du nom d'utilisateur après trim", async () => {
    for (const length of [3, 32]) {
      const username = "A".repeat(length);
      const result = await validate({
        ...VALID_INPUT,
        username: ` ${username} `,
      });
      assert.ok(result instanceof RegisterDto);
      assert.equal(result.username, username);
    }

    for (const length of [2, 33]) {
      await expectInvalid({
        ...VALID_INPUT,
        username: ` ${"A".repeat(length)} `,
      });
    }
  });

  it("accepte 12 caractères de mot de passe et en refuse 11", async () => {
    const password = " ".repeat(2) + "é".repeat(10);
    const result = await validate({ ...VALID_INPUT, password });
    assert.ok(result instanceof RegisterDto);
    assert.equal(result.password, password);
    await expectInvalid({ ...VALID_INPUT, password: password.slice(1) });
  });

  it("refuse chaque champ manquant, nul ou vide", async () => {
    for (const field of Object.keys(VALID_INPUT)) {
      const missing = Object.fromEntries(
        Object.entries(VALID_INPUT).filter(([key]) => key !== field),
      );
      await expectInvalid(missing);
      await expectInvalid({ ...VALID_INPUT, [field]: null });
      await expectInvalid({ ...VALID_INPUT, [field]: "" });
    }
  });

  it("refuse les types incorrects sans conversion implicite", async () => {
    for (const field of Object.keys(VALID_INPUT)) {
      for (const invalidValue of [
        123456789012,
        true,
        { value: "fr" },
        ["fr"],
      ]) {
        await expectInvalid({ ...VALID_INPUT, [field]: invalidValue });
      }
    }
  });

  it("refuse un email mal formé, une locale invalide et les propriétés inconnues", async () => {
    await expectInvalid({ ...VALID_INPUT, email: "  Alice@  " });
    for (const locale of ["es", "FR", " en "]) {
      await expectInvalid({ ...VALID_INPUT, locale });
    }
    await expectInvalid({ ...VALID_INPUT, confirmed: true });
    await expectInvalid({ ...VALID_INPUT, passwordHash: "hash-factice" });
  });
});

@Controller("test/registration-input")
class RegistrationInputTestController {
  @Public()
  @Post()
  validate(@Body() input: RegisterDto): Omit<RegisterDto, "password"> {
    return {
      email: input.email,
      username: input.username,
      locale: input.locale,
    };
  }
}

describe("Validation HTTP de l'inscription", () => {
  let app: INestApplication<App>;

  before(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RegistrationInputTestController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  it("applique le pipe global au corps HTTP", async () => {
    await request(app.getHttpServer())
      .post("/test/registration-input")
      .send(VALID_INPUT)
      .expect(201)
      .expect({
        email: "alice@example.test",
        username: "AliceDev",
        locale: "fr",
      });
  });

  it("répond 400 avec le contrat d'erreur sans exposer de valeur sensible", async () => {
    const server = request(app.getHttpServer());
    await server
      .post("/test/registration-input")
      .send({ ...VALID_INPUT, password: "court" })
      .expect(400)
      .expect(VALIDATION_ERROR);
    await server
      .post("/test/registration-input")
      .send({ ...VALID_INPUT, confirmed: true })
      .expect(400)
      .expect(VALIDATION_ERROR);
  });
});
