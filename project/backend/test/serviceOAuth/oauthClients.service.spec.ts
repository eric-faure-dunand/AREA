import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConfigService } from "@nestjs/config";
import { ConnectorRegistry } from "../../src/connectors/connectorRegistry";
import { DECLARED_SERVICES } from "../../src/connectors/declaredConnectors";
import { OAuthClientsService } from "../../src/serviceOAuth/oauthClients.service";
import {
  OAuthProvider,
  OAuthServiceId,
} from "../../src/serviceOAuth/oauthProvider";
import { component } from "../connectors/componentFixture";

const SETTINGS = {
  SERVER_PUBLIC_URL: "https://api.example.test",
  NODE_ENV: "production",
  GOOGLE_OAUTH_CLIENT_ID: "client-google",
  GOOGLE_OAUTH_CLIENT_SECRET: "secret-google",
  GITHUB_OAUTH_CLIENT_ID: "client-github",
  GITHUB_OAUTH_CLIENT_SECRET: "secret-github",
  INSTAGRAM_OAUTH_CLIENT_ID: "client-instagram",
  INSTAGRAM_OAUTH_CLIENT_SECRET: "secret-instagram",
};

function provider(serviceId: OAuthServiceId): OAuthProvider {
  return {
    serviceId,
    authorizationUrl: `https://${serviceId}.example.test/autoriser`,
    tokenUrl: `https://${serviceId}.example.test/jeton`,
    usesPkce: false,
  };
}

function clients(
  settings: Record<string, string | undefined> = SETTINGS,
  registry = new ConnectorRegistry(DECLARED_SERVICES),
) {
  return new OAuthClientsService(new ConfigService(settings), registry, [
    provider("google"),
    provider("github"),
    provider("instagram"),
  ]);
}

function authorizationParams(
  service: OAuthClientsService,
  serviceId: OAuthServiceId,
): Record<string, string> {
  const client = service.find(serviceId);
  assert.ok(client);
  return Object.fromEntries(
    new URL(client.authorizationUrl("etat", null)).searchParams,
  );
}

describe("OAuthClientsService", () => {
  it("demande les portées C2 des composants déclarés et l'adresse de retour du service", () => {
    const params = authorizationParams(clients(), "google");
    assert.equal(params.client_id, "client-google");
    assert.equal(
      params.redirect_uri,
      "https://api.example.test/api/services/google/callback",
    );
    assert.equal(
      params.scope,
      [
        "https://www.googleapis.com/auth/gmail.readonly",
        "https://www.googleapis.com/auth/calendar.events.readonly",
        "https://www.googleapis.com/auth/gmail.send",
        "https://www.googleapis.com/auth/calendar.events.owned",
      ].join(" "),
    );
  });

  it("ne demande aucune portée pour des permissions de dépôt GitHub", () => {
    assert.equal(authorizationParams(clients(), "github").scope, undefined);
  });

  it("demande une seule fois une portée partagée par plusieurs composants", () => {
    assert.equal(
      authorizationParams(clients(), "instagram").scope,
      "instagram_business_basic instagram_business_manage_comments instagram_business_content_publish",
    );
  });

  it("ne demande que les portées des composants déclarés", () => {
    const registry = new ConnectorRegistry([
      {
        id: "instagram",
        name: { fr: "Instagram", en: "Instagram" },
        description: { fr: "Instagram", en: "Instagram" },
        actions: [component("instagram_post_published")],
        reactions: [],
      },
    ]);
    assert.equal(
      authorizationParams(clients(SETTINGS, registry), "instagram").scope,
      "instagram_business_basic",
    );
  });

  it("ne construit pas de client sans fournisseur, identifiants ou adresse publique valide", () => {
    assert.equal(clients().find("discord"), undefined);
    for (const missing of [
      { GOOGLE_OAUTH_CLIENT_ID: undefined },
      { GOOGLE_OAUTH_CLIENT_SECRET: "" },
      { SERVER_PUBLIC_URL: undefined },
      { SERVER_PUBLIC_URL: "http://api.example.test" },
      { SERVER_PUBLIC_URL: "https://api.example.test/prefixe" },
    ]) {
      assert.equal(
        clients({ ...SETTINGS, ...missing }).find("google"),
        undefined,
        JSON.stringify(missing),
      );
    }
  });
});
