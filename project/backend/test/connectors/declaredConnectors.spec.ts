// Vérifie les connecteurs déclarés : les contrôles portent sur toute la liste,
// si bien qu'un service ajouté est vérifié sans nouveau test. Les workflows
// d'exemple (WORKFLOWS.md §6) doivent trouver leurs paramètres et leurs clés.
import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Test } from "@nestjs/testing";
import {
  ComponentDeclaration,
  ParamDeclaration,
} from "../../src/connectors/connectorContract";
import {
  ConnectorRegistry,
  ConnectorsModule,
} from "../../src/connectors/connectors.module";
import {
  DECLARED_CONNECTORS,
  DECLARED_OAUTH_PROVIDERS,
  DECLARED_SERVICES,
} from "../../src/connectors/declaredConnectors";
import { SERVICE_AUTHORIZATIONS } from "../../src/serviceAuthorization/serviceAuthorization";
import { OAUTH_PROVIDERS } from "../../src/serviceOAuth/oauthProvider";
import {
  WorkflowDefinition,
  WorkflowNode,
} from "../../src/workflows/workflowDefinition";
import {
  areaWorkflow,
  finalWorkflow,
  mvpWorkflow,
} from "../workflows/workflowExamples";

const REFERENCE = /\{\{\s*(\w+)\.(\w+)\s*\}\}/g;

function allComponents(): ComponentDeclaration[] {
  return DECLARED_SERVICES.flatMap((service) => [
    ...service.actions,
    ...service.reactions,
  ]);
}

function nodesOf(definition: WorkflowDefinition): WorkflowNode[] {
  const { trigger, reactions, condition } = definition;
  return [
    trigger,
    ...reactions,
    ...(condition
      ? [condition, ...condition.onTrue, ...condition.onFalse]
      : []),
  ];
}

/** Textes d'un nœud où une référence `{{ nœud.clé }}` peut apparaître. */
function textsOf(node: WorkflowNode): string {
  return (
    node.type === "condition"
      ? [node.left, node.right]
      : Object.values(node.params)
  ).join(" ");
}

function assertParamsDeclared(
  node: WorkflowNode,
  declaration: ComponentDeclaration | undefined,
): void {
  if (node.type === "condition") {
    return;
  }
  const declared = declaration?.params.map(({ name }) => name);
  for (const name of Object.keys(node.params)) {
    assert.ok(declared?.includes(name), `${node.id}.params.${name}`);
  }
}

function hasBounds(
  param: ParamDeclaration,
): param is ParamDeclaration & { min?: number; max?: number } {
  return param.type === "number" || param.type === "duration";
}

describe("Connecteurs déclarés", () => {
  const registry = new ConnectorRegistry(DECLARED_SERVICES);

  it("déclarent les six services dans l'ordre du catalogue", () => {
    assert.deepEqual(
      registry.services().map((service) => service.id),
      ["nasa", "discord", "github", "google", "instagram", "weather"],
    );
  });

  it("donnent à chaque autorisation OAuth2 l'identifiant de son service, et seulement aux services à connecter", () => {
    for (const { service, oauth } of DECLARED_CONNECTORS) {
      if (oauth !== undefined) {
        assert.equal(oauth.serviceId, service.id);
        assert.equal(SERVICE_AUTHORIZATIONS[service.id].connection, "oauth2");
      }
    }
    assert.deepEqual(
      DECLARED_OAUTH_PROVIDERS.map(({ serviceId }) => serviceId),
      ["github", "google", "instagram"],
    );
  });

  it("déclarent tous les composants de C2 pour GitHub, Google et Instagram", () => {
    for (const serviceId of ["github", "google", "instagram"] as const) {
      const service = registry
        .services()
        .find((candidate) => candidate.id === serviceId);
      assert.ok(service);
      const declared = [...service.actions, ...service.reactions].map(
        ({ id }) => id,
      );
      assert.deepEqual(
        declared.sort(),
        Object.keys(SERVICE_AUTHORIZATIONS[serviceId].components).sort(),
        serviceId,
      );
    }
  });

  it("déclarent les deux Actions météo, sans REAction", () => {
    const weather = registry.services().find(({ id }) => id === "weather");
    assert.deepEqual(
      weather?.actions.map(({ id }) => id),
      ["weather_rain_forecast", "weather_temperature_below_threshold"],
    );
    assert.deepEqual(weather.reactions, []);
  });

  it("nomment une seule fois chaque paramètre et chaque clé d'un composant", () => {
    for (const component of allComponents()) {
      for (const names of [
        component.params.map(({ name }) => name),
        component.publishes.map(({ key }) => key),
      ]) {
        assert.equal(new Set(names).size, names.length, component.id);
      }
    }
  });

  it("gardent chaque valeur par défaut dans les bornes de son paramètre", () => {
    for (const component of allComponents()) {
      for (const param of component.params.filter(hasBounds)) {
        const { min = -Infinity, max = Infinity } = param;
        assert.ok(min <= max, `${component.id}.${param.name}`);
        if (param.default !== undefined) {
          const value = Number(param.default);
          assert.ok(
            value >= min && value <= max,
            `${component.id}.${param.name}`,
          );
        }
      }
    }
  });

  it("acceptent les paramètres et publient les clés que les exemples référencent", () => {
    for (const definition of [mvpWorkflow(), finalWorkflow(), areaWorkflow()]) {
      const nodes = nodesOf(definition);
      const declarations = new Map(
        nodes.flatMap((node) =>
          node.type === "condition"
            ? []
            : [[node.id, registry.findComponent(node.component)?.declaration]],
        ),
      );
      for (const node of nodes) {
        assertParamsDeclared(node, declarations.get(node.id));
        for (const [, nodeId, key] of textsOf(node).matchAll(REFERENCE)) {
          const published = declarations
            .get(nodeId)
            ?.publishes.map((output) => output.key);
          assert.ok(published?.includes(key), `${node.id} → ${nodeId}.${key}`);
        }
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

  it("sont enregistrés au démarrage du module avec leurs autorisations OAuth2", async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConnectorsModule],
    }).compile();
    const started = moduleRef.get(ConnectorRegistry);
    assert.ok(started.findComponent("nasa_apod_published"));
    assert.ok(started.findComponent("weather_rain_forecast"));
    assert.equal(moduleRef.get(OAUTH_PROVIDERS), DECLARED_OAUTH_PROVIDERS);
    await moduleRef.close();
  });
});
