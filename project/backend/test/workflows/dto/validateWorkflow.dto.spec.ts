// Vérifie le corps de la validation à blanc avec le pipe de production.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequestException } from "@nestjs/common";
import { ApiValidationPipe } from "../../../src/common/validation/apiValidation.pipe";
import { ValidateWorkflowDto } from "../../../src/workflows/dto/validateWorkflow.dto";
import { WorkflowDefinitionDto } from "../../../src/workflows/dto/workflowDefinition.dto";
import { mvpWorkflow } from "../workflowExamples";

const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};

describe("ValidateWorkflowDto via le ValidationPipe", () => {
  const pipe = new ApiValidationPipe();

  function validate(body: unknown): Promise<unknown> {
    return pipe.transform(JSON.parse(JSON.stringify(body)), {
      type: "body",
      metatype: ValidateWorkflowDto,
    });
  }

  it("convertit la définition reçue", async () => {
    const result = await validate({ definition: mvpWorkflow() });
    assert.ok(result instanceof ValidateWorkflowDto);
    assert.ok(result.definition instanceof WorkflowDefinitionDto);
    assert.deepEqual(
      JSON.parse(JSON.stringify(result.definition)),
      mvpWorkflow(),
    );
  });

  it("refuse une définition absente, mal formée ou accompagnée d'un autre champ", async () => {
    for (const body of [
      {},
      { definition: [] },
      { definition: { ...mvpWorkflow(), version: 2 } },
      { definition: mvpWorkflow(), name: "Workflow" },
    ]) {
      await assert.rejects(validate(body), (error: unknown) => {
        assert.ok(error instanceof BadRequestException);
        assert.deepEqual(error.getResponse(), VALIDATION_ERROR);
        return true;
      });
    }
  });
});
