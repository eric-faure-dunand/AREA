// Tests unitaires du modèle de workflow : node --test shared/builder/workflow.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  addReaction,
  allSteps,
  type CatalogueLike,
  findComponent,
  keysBefore,
  moveStep,
  referenceWorkflow,
  removeStep,
} from "./workflow.ts";

const catalogue: CatalogueLike = JSON.parse(readFileSync(new URL("../about.json", import.meta.url), "utf8"));
const discord = findComponent(catalogue, "discord_send_message");

test("le workflow de référence a 4 réactions dans la branche oui", () => {
  const w = referenceWorkflow();
  assert.equal(w.yes.length, 4);
  assert.equal(w.no.length, 1);
});

test("une réaction ne voit que les clés des nœuds antérieurs de sa branche", () => {
  const refs = keysBefore(referenceWorkflow(), "node_4", catalogue).map((k) => k.ref);
  assert.ok(refs.includes("{{ trigger.pr_title }}"));
  assert.ok(refs.includes("{{ node_3.event_url }}"));
  assert.ok(!refs.includes("{{ node_5.message_id }}"), "nœud postérieur");
  assert.ok(!refs.some((r) => r.startsWith("{{ node_6.")), "autre branche");
});

test("la branche non ne voit pas les nœuds de la branche oui", () => {
  const refs = keysBefore(referenceWorkflow(), "node_6", catalogue).map((k) => k.ref);
  assert.deepEqual(refs.filter((r) => !r.startsWith("{{ trigger.")), []);
});

test("aucun maximum structurel : 20 réactions s'ajoutent", () => {
  let w = referenceWorkflow();
  for (let i = 0; i < 20; i++) w = addReaction(w, "yes", discord);
  assert.equal(allSteps(w).length, 25);
  assert.equal(new Set(allSteps(w).map((s) => s.id)).size, 25, "identifiants uniques");
});

test("déplacer puis supprimer une réaction", () => {
  let w = moveStep(referenceWorkflow(), "node_3", -1);
  assert.deepEqual(w.yes.map((s) => s.id), ["node_3", "node_2", "node_4", "node_5"]);
  w = removeStep(w, "node_2");
  assert.deepEqual(w.yes.map((s) => s.id), ["node_3", "node_4", "node_5"]);
});
