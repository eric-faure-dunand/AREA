// Tests unitaires des règles de contenu (ME3), sans NestJS ni PostgreSQL.
// Les formes que le modèle interdit (second trigger, seconde condition,
// condition imbriquée, branches qui fusionnent) sont refusées avant, par les
// DTO : voir dto/workflowDefinition.dto.spec.ts.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ConditionNode,
  ReactionNode,
  WorkflowDefinition,
} from "../../src/workflows/workflowDefinition";
import { validateWorkflowDefinition } from "../../src/workflows/workflowValidation";
import {
  areaWorkflow,
  chainWorkflow,
  finalWorkflow,
  mvpWorkflow,
} from "./workflowExamples";

function reaction(id: string): ReactionNode {
  return {
    id,
    type: "reaction",
    component: "discord_send_message",
    params: { text: "Bonjour" },
  };
}

/** Le workflow du MVP avec une condition modifiée. */
function mvpWithCondition(
  changes: Partial<ConditionNode>,
  reactions: ReactionNode[] = [],
): WorkflowDefinition {
  const definition = mvpWorkflow();
  assert.ok(definition.condition);
  return {
    ...definition,
    reactions,
    condition: { ...definition.condition, ...changes },
  };
}

describe("validateWorkflowDefinition", () => {
  it("accepte les workflows du MVP, du Final, une AREA et 500 réactions", () => {
    for (const definition of [
      mvpWorkflow(),
      finalWorkflow(),
      areaWorkflow(),
      chainWorkflow(500),
    ]) {
      assert.deepEqual(validateWorkflowDefinition(definition), []);
    }
  });

  it("accepte une seule réaction, sans condition ou dans une branche", () => {
    assert.deepEqual(validateWorkflowDefinition(chainWorkflow(1)), []);
    assert.deepEqual(
      validateWorkflowDefinition(mvpWithCondition({ onFalse: [] })),
      [],
    );
  });

  it("accepte une condition aux deux branches vides après une réaction", () => {
    const definition = mvpWithCondition({ onTrue: [], onFalse: [] }, [
      reaction("node_2"),
    ]);
    assert.deepEqual(validateWorkflowDefinition(definition), []);
  });

  it("refuse un workflow sans réaction, avec ou sans condition", () => {
    for (const definition of [
      chainWorkflow(0),
      mvpWithCondition({ onTrue: [], onFalse: [] }),
    ]) {
      assert.deepEqual(validateWorkflowDefinition(definition), [
        { rule: "NO_REACTION" },
      ]);
    }
  });

  it("refuse un identifiant répété, où que soient les deux nœuds", () => {
    const cases: [string, WorkflowDefinition][] = [
      [
        "node_1",
        {
          ...chainWorkflow(1),
          reactions: [reaction("node_1"), reaction("node_1")],
        },
      ],
      // Une réaction avant la condition prend l'identifiant de celle-ci.
      ["node_1", mvpWithCondition({}, [reaction("node_1")])],
      // Les deux branches ne partagent pas leurs identifiants.
      ["node_2", mvpWithCondition({ onFalse: [reaction("node_2")] })],
      [
        "node_4",
        mvpWithCondition({ onTrue: [reaction("node_4")] }, [
          reaction("node_4"),
        ]),
      ],
    ];
    for (const [nodeId, definition] of cases) {
      assert.deepEqual(validateWorkflowDefinition(definition), [
        { nodeId, rule: "DUPLICATE_NODE_ID" },
      ]);
    }
  });

  it("signale une fois un identifiant répété trois fois, et chaque identifiant répété", () => {
    const definition = mvpWithCondition(
      {
        onTrue: [reaction("node_2"), reaction("node_5")],
        onFalse: [reaction("node_5"), reaction("node_2")],
      },
      [reaction("node_2")],
    );
    assert.deepEqual(validateWorkflowDefinition(definition), [
      { nodeId: "node_2", rule: "DUPLICATE_NODE_ID" },
      { nodeId: "node_5", rule: "DUPLICATE_NODE_ID" },
    ]);
  });
});
