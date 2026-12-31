import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INSTAGRAM_OAUTH } from "../../../src/connectors/instagram/instagramOAuth";
import { TokenResponseError } from "../../../src/serviceOAuth/oauthProvider";
import { providerContext } from "../providerContext";

const SHORT_LIVED = {
  access_token: "court-factice",
  user_id: "17841400000000000",
  permissions: "instagram_business_basic,instagram_business_content_publish",
};
const LONG_LIVED = {
  access_token: "long-factice",
  token_type: "bearer",
  expires_in: 5_184_000,
};

describe("Autorisation Instagram", () => {
  it("sépare les portées par des virgules, sans PKCE", () => {
    assert.equal(INSTAGRAM_OAUTH.usesPkce, false);
    assert.equal(INSTAGRAM_OAUTH.scopeSeparator, ",");
  });

  it("échange le jeton d'une heure contre le jeton de 60 jours et lit le nom du compte", async () => {
    const { context, fetchJson } = providerContext(
      [LONG_LIVED, { data: [{ user_id: "1784", username: "area.test" }] }],
      ["instagram_business_basic"],
    );
    const before = Date.now();
    const connection = await INSTAGRAM_OAUTH.toConnection?.(
      { data: [SHORT_LIVED] },
      context,
    );
    assert.deepEqual(connection?.credentials, {
      accessToken: "long-factice",
      refreshToken: null,
    });
    assert.deepEqual(connection.scopes, [
      "instagram_business_basic",
      "instagram_business_content_publish",
    ]);
    assert.equal(connection.account, "area.test");
    assert.ok(connection.expiresAt);
    assert.ok(connection.expiresAt.getTime() >= before + 5_184_000_000);
    const [exchange, profile] = fetchJson.mock.calls.map(
      ({ arguments: [url] }) => new URL(url),
    );
    assert.equal(
      exchange.origin + exchange.pathname,
      "https://graph.instagram.com/access_token",
    );
    assert.deepEqual(Object.fromEntries(exchange.searchParams), {
      grant_type: "ig_exchange_token",
      client_secret: "secret-factice",
      access_token: "court-factice",
    });
    assert.equal(profile.pathname, "/me");
    assert.deepEqual(Object.fromEntries(profile.searchParams), {
      fields: "user_id,username",
      access_token: "long-factice",
    });
  });

  it("lit aussi une réponse sans enveloppe et garde les portées demandées", async () => {
    const { context } = providerContext(
      [LONG_LIVED, { username: "area.test" }],
      ["instagram_business_basic"],
    );
    const connection = await INSTAGRAM_OAUTH.toConnection?.(
      { access_token: "court-factice" },
      context,
    );
    assert.deepEqual(connection?.scopes, ["instagram_business_basic"]);
    assert.equal(connection.account, "area.test");
  });

  it("refuse une réponse sans jeton, sans appeler l'API", async () => {
    for (const response of [
      { data: [] },
      { data: [{}] },
      { error_type: "OAuthException" },
    ]) {
      const { context, fetchJson } = providerContext([]);
      await assert.rejects(
        INSTAGRAM_OAUTH.toConnection?.(response, context) ?? Promise.resolve(),
        TokenResponseError,
      );
      assert.equal(fetchJson.mock.callCount(), 0);
    }
  });
});
