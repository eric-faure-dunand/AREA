// Vérifie le corps de création d'un workflow avec le pipe de production.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequestException } from "@nestjs/common";
import { ApiValidationPipe } from "../../../src/common/validation/apiValidation.pipe";
import { SaveWorkflowDto } from "../../../src/workflows/dto/saveWorkflow.dto";
import { WorkflowDefinitionDto } from "../../../src/workflows/dto/workflowDefinition.dto";
import { mvpWorkflow } from "../workflowExamples";

const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};

/** Simule le JSON reçu par le serveur. */
function received(body: Record<string, unknown>): unknown {
  return JSON.parse(JSON.stringify(body));
}

describe("SaveWorkflowDto via le ValidationPipe", () => {
  const pipe = new ApiValidationPipe();

  function validate(body: Record<string, unknown>): Promise<unknown> {
    return pipe.transform(received(body), {
      type: "body",
      metatype: SaveWorkflowDto,
    });
  }

  async function expectInvalid(body: Record<string, unknown>): Promise<void> {
    await assert.rejects(validate(body), (error: unknown) => {
      assert.ok(error instanceof BadRequestException);
      assert.deepEqual(error.getResponse(), VALIDATION_ERROR);
      return true;
    });
  }

  it("retire les espaces autour du nom et convertit la définition", async () => {
    const result = await validate({
      name: "  Photo de l'espace du jour  ",
      definition: mvpWorkflow(),
    });
    assert.ok(result instanceof SaveWorkflowDto);
    assert.equal(result.name, "Photo de l'espace du jour");
    assert.ok(result.definition instanceof WorkflowDefinitionDto);
    assert.deepEqual(
      JSON.parse(JSON.stringify(result.definition)),
      mvpWorkflow(),
    );
  });

  it("accepte un nom de 1 à 100 caractères", async () => {
    for (const name of ["a", "é".repeat(100)]) {
      const result = await validate({ name, definition: mvpWorkflow() });
      assert.ok(result instanceof SaveWorkflowDto);
      assert.equal(result.name, name);
    }
  });

  it("refuse un nom vide, fait d'espaces ou de plus de 100 caractères", async () => {
    for (const name of ["", "   ", "a".repeat(101)]) {
      await expectInvalid({ name, definition: mvpWorkflow() });
    }
  });

  it("refuse un nom ou une définition absents ou du mauvais type", async () => {
    await expectInvalid({ definition: mvpWorkflow() });
    await expectInvalid({ name: "Workflow" });
    for (const name of [null, 123, ["Workflow"]]) {
      await expectInvalid({ name, definition: mvpWorkflow() });
    }
    for (const definition of [null, "texte", [], [mvpWorkflow()]]) {
      await expectInvalid({ name: "Workflow", definition });
    }
  });

  it("refuse une définition mal formée et les champs que le client ne fixe pas", async () => {
    await expectInvalid({
      name: "Workflow",
      definition: { ...mvpWorkflow(), version: 2 },
    });
    for (const field of ["id", "enabled", "state", "userId"]) {
      await expectInvalid({
        name: "Workflow",
        definition: mvpWorkflow(),
        [field]: field === "enabled",
      });
    }
  });
});
