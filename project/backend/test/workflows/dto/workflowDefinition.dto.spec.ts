// Tests des DTO de frontière d'une définition de workflow.
// - Unitaires : class-validator seul, comme le fait le ValidationPipe.
// - Fonctionnels : le ValidationPipe de NestJS, avec les options de SEC-3,
//   reçoit le JSON tel qu'un client l'enverrait : c'est la frontière de la
//   route d'enregistrement (SaveWorkflowDto).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { ValidationError, validate } from "class-validator";
import { WorkflowDefinitionDto } from "../../../src/workflows/dto/workflowDefinition.dto";
import { WorkflowDefinition } from "../../../src/workflows/workflowDefinition";
import {
  areaWorkflow,
  chainWorkflow,
  finalWorkflow,
  mvpWorkflow,
} from "../workflowExamples";

/** Options imposées par SEC-3 : les champs inconnus sont refusés. */
const VALIDATION_OPTIONS = { whitelist: true, forbidNonWhitelisted: true };

/** Simule le JSON reçu : les objets passés ne doivent pas être partagés. */
function asReceived(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

/** Messages d'erreur à plat, préfixés par le chemin de la propriété. */
function flattenErrors(errors: ValidationError[], parentPath = ""): string[] {
  return errors.flatMap((error) => {
    const path =
      parentPath === "" ? error.property : `${parentPath}.${error.property}`;
    const own = Object.values(error.constraints ?? {}).map(
      (message) => `${path}: ${message}`,
    );
    return [...own, ...flattenErrors(error.children ?? [], path)];
  });
}

async function shapeErrors(plain: unknown): Promise<string[]> {
  const definition = plainToInstance(WorkflowDefinitionDto, asReceived(plain));
  return flattenErrors(await validate(definition, VALIDATION_OPTIONS));
}

async function assertRefused(plain: unknown, expected: string): Promise<void> {
  const errors = await shapeErrors(plain);
  assert.ok(
    errors.some((message) => message.includes(expected)),
    `attendu « ${expected} », reçu : ${JSON.stringify(errors)}`,
  );
}

/** Le MVP avec une condition modifiée. */
function mvpWithCondition(changes: Record<string, unknown>): unknown {
  const definition = mvpWorkflow();
  return { ...definition, condition: { ...definition.condition, ...changes } };
}

describe("WorkflowDefinitionDto (unitaire)", () => {
  it("accepte les workflows du MVP, du Final et une AREA", async () => {
    for (const definition of [mvpWorkflow(), finalWorkflow(), areaWorkflow()]) {
      assert.deepEqual(await shapeErrors(definition), []);
    }
  });

  it("accepte 500 réactions : aucun maximum", async () => {
    assert.deepEqual(await shapeErrors(chainWorkflow(500)), []);
  });

  it("accepte une branche vide", async () => {
    assert.deepEqual(await shapeErrors(mvpWithCondition({ onFalse: [] })), []);
  });

  it("refuse un second trigger", async () => {
    const definition = mvpWorkflow();
    await assertRefused(
      { ...definition, triggers: [definition.trigger] },
      "property triggers should not exist",
    );
  });

  it("refuse une seconde condition", async () => {
    const definition = mvpWorkflow();
    await assertRefused(
      { ...definition, conditions: [definition.condition] },
      "property conditions should not exist",
    );
  });

  it("refuse un tableau à la place d'un nœud", async () => {
    const definition = mvpWorkflow();
    for (const [plain, expected] of [
      [{ ...definition, trigger: [] }, "trigger: trigger must be an object"],
      [
        { ...definition, condition: [] },
        "condition: condition must be an object",
      ],
      [
        { ...definition, reactions: [[]] },
        "reactions: each value in reactions must be an object",
      ],
      [
        mvpWithCondition({ onTrue: [[]] }),
        "condition.onTrue: each value in onTrue must be an object",
      ],
    ] as const) {
      await assertRefused(plain, expected);
    }
  });

  it("refuse un trigger qui n'est pas de type trigger", async () => {
    const definition = mvpWorkflow();
    await assertRefused(
      { ...definition, trigger: { ...definition.trigger, type: "reaction" } },
      "trigger.type: type must be equal to trigger",
    );
  });

  it("refuse une condition imbriquée dans une branche", async () => {
    const definition = mvpWorkflow();
    await assertRefused(
      mvpWithCondition({ onTrue: [definition.condition] }),
      "condition.onTrue.0.type: type must be equal to reaction",
    );
  });

  it("refuse une condition sans second successeur", async () => {
    await assertRefused(
      mvpWithCondition({ onFalse: undefined }),
      "condition.onFalse: onFalse must be an array",
    );
  });

  it("refuse un opérateur hors de la liste", async () => {
    await assertRefused(
      mvpWithCondition({ operator: "matches" }),
      "condition.operator: operator must be one of the following values",
    );
  });

  it("refuse un lien libre entre nœuds (next)", async () => {
    const definition = areaWorkflow();
    await assertRefused(
      {
        ...definition,
        reactions: [{ ...definition.reactions[0], next: "trigger" }],
      },
      "property next should not exist",
    );
  });

  it("refuse un paramètre qui n'est pas du texte", async () => {
    const definition = areaWorkflow();
    await assertRefused(
      {
        ...definition,
        reactions: [{ ...definition.reactions[0], params: { minutes: 30 } }],
      },
      "reactions.0.params: params must be an object whose values are strings",
    );
  });

  it("refuse un identifiant qui ne suit pas node_N", async () => {
    const definition = areaWorkflow();
    await assertRefused(
      {
        ...definition,
        reactions: [{ ...definition.reactions[0], id: "step-1" }],
      },
      "reactions.0.id: id must match",
    );
  });

  it("refuse une version inconnue", async () => {
    await assertRefused(
      { ...mvpWorkflow(), version: 2 },
      "version: version must be equal to 1",
    );
  });

  it("refuse une définition sans clé condition (null est obligatoire)", async () => {
    const withoutCondition: Partial<WorkflowDefinition> = areaWorkflow();
    delete withoutCondition.condition;
    await assertRefused(
      withoutCondition,
      "condition: condition must be an object",
    );
  });

  it("refuse l'ancien format en graphe de nœuds", async () => {
    await assertRefused(
      { version: 1, nodes: [] },
      "property nodes should not exist",
    );
  });
});

describe("WorkflowDefinitionDto à travers le ValidationPipe (fonctionnel)", () => {
  const pipe = new ValidationPipe({ ...VALIDATION_OPTIONS, transform: true });
  const metadata = { type: "body", metatype: WorkflowDefinitionDto } as const;

  /** Réponse d'erreur du pipe, ou échec du test s'il n'a pas refusé. */
  async function refusal(
    plain: unknown,
  ): Promise<{ statusCode: number; message: string[] }> {
    try {
      await pipe.transform(asReceived(plain), metadata);
    } catch (error) {
      assert.ok(error instanceof BadRequestException);
      // getResponse() est typé `string | object` ; le ValidationPipe renvoie
      // toujours un objet { statusCode, message: string[], error }.
      return error.getResponse() as { statusCode: number; message: string[] };
    }
    assert.fail("la définition aurait dû être refusée");
  }

  it("laisse passer le workflow du Final et le relit sans perte", async () => {
    const sent: WorkflowDefinition = finalWorkflow();
    const received: unknown = await pipe.transform(asReceived(sent), metadata);
    assert.ok(received instanceof WorkflowDefinitionDto);
    assert.deepEqual(asReceived(received), sent);
  });

  it("laisse passer une chaîne de 500 réactions", async () => {
    const received: unknown = await pipe.transform(
      asReceived(chainWorkflow(500)),
      metadata,
    );
    assert.ok(received instanceof WorkflowDefinitionDto);
    assert.equal(received.reactions.length, 500);
  });

  it("répond 400 en nommant le nœud fautif pour une condition imbriquée", async () => {
    const definition = mvpWorkflow();
    const response = await refusal(
      mvpWithCondition({ onTrue: [definition.condition] }),
    );
    assert.equal(response.statusCode, 400);
    assert.ok(
      response.message.includes(
        "condition.onTrue.0.type must be equal to reaction",
      ),
      JSON.stringify(response.message),
    );
  });

  it("répond 400 pour un corps qui n'est pas un objet", async () => {
    const response = await refusal("pas un workflow");
    assert.equal(response.statusCode, 400);
  });
});
