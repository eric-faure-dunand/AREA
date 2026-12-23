import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequestException } from "@nestjs/common";
import { LoginDto } from "../../../src/auth/dto/login.dto";
import { ApiValidationPipe } from "../../../src/common/validation/apiValidation.pipe";

describe("LoginDto via le ValidationPipe", () => {
  const pipe = new ApiValidationPipe();
  const input = {
    identifier: "  Alice@EXAMPLE.TEST  ",
    password: "  Mot de Passe É\u{1F510}  ",
  };

  function validate(body: Record<string, unknown>): Promise<unknown> {
    return pipe.transform(body, { type: "body", metatype: LoginDto });
  }

  it("conserve l'identifiant et le mot de passe tels que reçus", async () => {
    const result = await validate(input);
    assert.ok(result instanceof LoginDto);
    assert.equal(result.identifier, input.identifier);
    assert.equal(result.password, input.password);
  });

  it("refuse les champs absents, vides, mal typés ou inconnus sans exposer leur valeur", async () => {
    for (const body of [
      { identifier: input.identifier },
      { password: input.password },
      { ...input, identifier: "  " },
      { ...input, identifier: null },
      { ...input, password: "" },
      { ...input, password: 123 },
      { ...input, passwordHash: "hash-factice" },
    ]) {
      await assert.rejects(validate(body), (error: unknown) => {
        assert.ok(error instanceof BadRequestException);
        assert.equal(error.getStatus(), 400);
        assert.deepEqual(error.getResponse(), {
          code: "VALIDATION_ERROR",
          message: "Invalid request",
        });
        return true;
      });
    }
  });
});
