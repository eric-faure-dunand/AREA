// Vérifie que les services déclarés couvrent le workflow du MVP
// (WORKFLOWS.md §6.1) et que le module construit leur registre au démarrage.
import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Test } from "@nestjs/testing";
import {
  ConnectorRegistry,
  ConnectorsModule,
} from "../../src/connectors/connectors.module";
import { DECLARED_SERVICES } from "../../src/connectors/declaredServices";
import { mvpWorkflow } from "../workflows/workflowExamples";

describe("Services déclarés", () => {
  const registry = new ConnectorRegistry(DECLARED_SERVICES);

  it("déclarent NASA puis Discord", () => {
    assert.deepEqual(
      registry.services().map((service) => service.id),
      ["nasa", "discord"],
    );
  });

  it("publient les clés que le workflow du MVP référence", () => {
    const definition = mvpWorkflow();
    const trigger = registry.findComponent(definition.trigger.component);
    assert.equal(trigger?.kind, "action");
    assert.deepEqual(
      trigger.declaration.publishes.map(({ key }) => key),
      ["title", "media_type", "url", "explanation", "date"],
    );
  });

  it("acceptent les paramètres des réactions du workflow du MVP", () => {
    const { condition } = mvpWorkflow();
    assert.ok(condition);
    for (const node of [...condition.onTrue, ...condition.onFalse]) {
      const reaction = registry.findComponent(node.component);
      assert.equal(reaction?.kind, "reaction");
      const declared = reaction.declaration.params.map(({ name }) => name);
      for (const name of Object.keys(node.params)) {
        assert.ok(declared.includes(name), `${node.id}.params.${name}`);
      }
    }
  });

  it("limitent le message Discord à 2 000 caractères et exigent le texte", () => {
    const text = registry
      .findComponent("discord_send_message")
      ?.declaration.params.find(({ name }) => name === "text");
    assert.ok(text?.type === "text");
    assert.equal(text.required, true);
    assert.equal(text.acceptsReferences, true);
    assert.equal(text.maxLength, 2000);
  });

  it("sont enregistrés au démarrage du module", async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConnectorsModule],
    }).compile();
    const started = moduleRef.get(ConnectorRegistry);
    assert.ok(started.findComponent("nasa_apod_published"));
    assert.ok(started.findComponent("discord_send_message"));
    await moduleRef.close();
  });
});
