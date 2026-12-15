// Tests unitaires du modèle de workflow, sans framework.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CONDITION_OPERATORS,
  NODE_ID_PATTERN,
  WorkflowDefinition,
} from "../../src/workflows/workflowDefinition";
import {
  areaWorkflow,
  chainWorkflow,
  finalWorkflow,
  mvpWorkflow,
} from "./workflowExamples";

/** Nombre total de réactions, branches comprises. */
function countReactions(definition: WorkflowDefinition): number {
  const { reactions, condition } = definition;
  const branches =
    condition === null ? 0 : condition.onTrue.length + condition.onFalse.length;
  return reactions.length + branches;
}

describe("WorkflowDefinition", () => {
  it("représente le workflow du MVP : 1 trigger, 1 condition à deux successeurs, 2 réactions", () => {
    const definition = mvpWorkflow();
    assert.equal(definition.trigger.type, "trigger");
    assert.equal(definition.condition?.type, "condition");
    assert.equal(definition.condition?.onTrue.length, 1);
    assert.equal(definition.condition?.onFalse.length, 1);
    assert.equal(countReactions(definition), 2);
  });

  it("représente le workflow du Final : 4 réactions dans la branche « oui »", () => {
    const definition = finalWorkflow();
    assert.equal(definition.condition?.onTrue.length, 4);
    assert.equal(countReactions(definition), 5);
  });

  it("représente une AREA sans condition", () => {
    const definition = areaWorkflow();
    assert.equal(definition.condition, null);
    assert.equal(countReactions(definition), 1);
  });

  it("ne fixe aucun maximum de réactions (500 dans une chaîne)", () => {
    assert.equal(countReactions(chainWorkflow(500)), 500);
  });

  it("se sérialise en JSON et se relit sans perte", () => {
    for (const definition of [
      mvpWorkflow(),
      finalWorkflow(),
      areaWorkflow(),
      chainWorkflow(500),
    ]) {
      assert.deepEqual(JSON.parse(JSON.stringify(definition)), definition);
    }
  });

  it("propose les opérateurs de WORKFLOWS.md, et eux seuls", () => {
    assert.deepEqual(
      [...CONDITION_OPERATORS],
      ["equals", "contains", "greater_than", "less_than"],
    );
  });

  it("accepte les identifiants node_N et refuse les autres", () => {
    for (const id of ["node_1", "node_9", "node_42", "node_500"]) {
      assert.match(id, NODE_ID_PATTERN);
    }
    for (const id of [
      "node_0",
      "node_01",
      "node_",
      "trigger",
      "node_1 ",
      "node-1",
    ]) {
      assert.doesNotMatch(id, NODE_ID_PATTERN);
    }
  });
});
