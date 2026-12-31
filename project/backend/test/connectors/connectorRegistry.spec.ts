// Tests unitaires du registre des connecteurs, sans NestJS.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ServiceDeclaration } from "../../src/connectors/connectorContract";
import { ConnectorRegistry } from "../../src/connectors/connectorRegistry";
import { DISCORD_SERVICE } from "../../src/connectors/discord/discordDeclaration";
import { NASA_SERVICE } from "../../src/connectors/nasa/nasaDeclaration";
import { component } from "./componentFixture";

function service(
  id: ServiceDeclaration["id"],
  changes: Partial<ServiceDeclaration> = {},
): ServiceDeclaration {
  return {
    id,
    name: { fr: id, en: id },
    description: { fr: id, en: id },
    actions: [],
    reactions: [],
    ...changes,
  };
}

describe("ConnectorRegistry", () => {
  it("trouve chaque composant avec son genre et son service", () => {
    const registry = new ConnectorRegistry([NASA_SERVICE, DISCORD_SERVICE]);
    const action = registry.findComponent("nasa_apod_published");
    assert.equal(action?.kind, "action");
    assert.equal(action.serviceId, "nasa");
    assert.equal(action.declaration, NASA_SERVICE.actions[0]);
    const reaction = registry.findComponent("discord_send_message");
    assert.equal(reaction?.kind, "reaction");
    assert.equal(reaction.serviceId, "discord");
  });

  it("ne trouve pas un composant non déclaré", () => {
    const registry = new ConnectorRegistry([NASA_SERVICE]);
    for (const id of ["discord_send_message", "inconnu", ""]) {
      assert.equal(registry.findComponent(id), undefined);
    }
  });

  it("garde l'ordre des services et lit la connexion dans C2", () => {
    const registry = new ConnectorRegistry([NASA_SERVICE, DISCORD_SERVICE]);
    assert.deepEqual(
      registry.services().map(({ id, connection }) => ({ id, connection })),
      [
        { id: "nasa", connection: "none" },
        { id: "discord", connection: "oauth2" },
      ],
    );
  });

  it("refuse un service déclaré deux fois", () => {
    assert.throws(
      () => new ConnectorRegistry([NASA_SERVICE, service("nasa")]),
      { message: "Service declared twice: nasa" },
    );
  });

  it("refuse un composant déclaré deux fois, même dans deux services", () => {
    assert.throws(
      () =>
        new ConnectorRegistry([
          NASA_SERVICE,
          service("weather", { actions: [component("nasa_apod_published")] }),
        ]),
      { message: "Component declared twice: nasa_apod_published" },
    );
    assert.throws(
      () =>
        new ConnectorRegistry([
          service("github", {
            actions: [component("github_issue_opened")],
            reactions: [component("github_issue_opened")],
          }),
        ]),
      { message: "Component declared twice: github_issue_opened" },
    );
  });

  it("refuse un composant OAuth2 sans portées dans C2", () => {
    assert.throws(
      () =>
        new ConnectorRegistry([
          service("discord", { reactions: [component("discord_send_file")] }),
        ]),
      { message: "Component without authorization: discord_send_file" },
    );
  });
});
