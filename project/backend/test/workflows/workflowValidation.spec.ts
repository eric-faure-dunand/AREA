// Tests unitaires des règles de contenu (ME3), sans NestJS ni PostgreSQL. Le
// catalogue est un registre des services livrés et des services d'exemple.
// Les formes que le modèle interdit (second trigger, seconde condition,
// condition imbriquée, branches qui fusionnent) sont refusées avant, par les
// DTO : voir dto/workflowDefinition.dto.spec.ts.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConnectorRegistry } from "../../src/connectors/connectorRegistry";
import { DECLARED_SERVICES } from "../../src/connectors/declaredServices";
import {
  ConditionNode,
  ReactionNode,
  WorkflowDefinition,
} from "../../src/workflows/workflowDefinition";
import {
  validateWorkflowDefinition,
  WorkflowViolation,
} from "../../src/workflows/workflowValidation";
import { exampleRegistry } from "../connectors/exampleServices";
import {
  areaWorkflow,
  chainWorkflow,
  finalWorkflow,
  mvpWorkflow,
} from "./workflowExamples";

const CATALOG = exampleRegistry();

function validate(definition: WorkflowDefinition): WorkflowViolation[] {
  return validateWorkflowDefinition(definition, CATALOG);
}

function reaction(
  id: string,
  component = "discord_send_message",
): ReactionNode {
  return { id, type: "reaction", component, params: { text: "Bonjour" } };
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
      assert.deepEqual(validate(definition), []);
    }
  });

  it("accepte une seule réaction, sans condition ou dans une branche", () => {
    assert.deepEqual(validate(chainWorkflow(1)), []);
    assert.deepEqual(validate(mvpWithCondition({ onFalse: [] })), []);
  });

  it("accepte une condition aux deux branches vides après une réaction", () => {
    const definition = mvpWithCondition({ onTrue: [], onFalse: [] }, [
      reaction("node_2"),
    ]);
    assert.deepEqual(validate(definition), []);
  });

  it("refuse un workflow sans réaction, avec ou sans condition", () => {
    for (const definition of [
      chainWorkflow(0),
      mvpWithCondition({ onTrue: [], onFalse: [] }),
    ]) {
      assert.deepEqual(validate(definition), [{ rule: "NO_REACTION" }]);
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
      assert.deepEqual(validate(definition), [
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
    assert.deepEqual(validate(definition), [
      { nodeId: "node_2", rule: "DUPLICATE_NODE_ID" },
      { nodeId: "node_5", rule: "DUPLICATE_NODE_ID" },
    ]);
  });

  it("refuse un composant inconnu, au trigger comme dans une réaction", () => {
    const definition = mvpWithCondition({
      onFalse: [reaction("node_3", "discord_send_file")],
    });
    definition.trigger.component = "nasa_mars_photo";
    assert.deepEqual(validate(definition), [
      { nodeId: "trigger", rule: "UNKNOWN_COMPONENT" },
      { nodeId: "node_3", rule: "UNKNOWN_COMPONENT" },
    ]);
  });

  it("refuse une REAction en trigger et une Action en réaction", () => {
    const definition = mvpWithCondition({}, [
      reaction("node_4", "github_issue_opened"),
    ]);
    definition.trigger.component = "discord_send_message";
    assert.deepEqual(validate(definition), [
      { nodeId: "trigger", rule: "WRONG_COMPONENT_KIND" },
      { nodeId: "node_4", rule: "WRONG_COMPONENT_KIND" },
    ]);
  });

  it("renvoie les problèmes de toutes les règles à la fois", () => {
    const definition = mvpWithCondition({
      onFalse: [reaction("node_2", "inconnu")],
    });
    assert.deepEqual(validate(definition), [
      { nodeId: "node_2", rule: "DUPLICATE_NODE_ID" },
      { nodeId: "node_2", rule: "UNKNOWN_COMPONENT" },
    ]);
  });

  it("avec les seuls services livrés, accepte le MVP et refuse GitHub", () => {
    const delivered = new ConnectorRegistry(DECLARED_SERVICES);
    assert.deepEqual(validateWorkflowDefinition(mvpWorkflow(), delivered), []);
    assert.deepEqual(validateWorkflowDefinition(areaWorkflow(), delivered), [
      { nodeId: "trigger", rule: "UNKNOWN_COMPONENT" },
    ]);
  });
});
