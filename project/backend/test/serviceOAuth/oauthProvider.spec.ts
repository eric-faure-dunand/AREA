import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isOAuthService,
  isServiceId,
  standardConnection,
  TokenResponseError,
} from "../../src/serviceOAuth/oauthProvider";

describe("standardConnection", () => {
  it("lit les jetons, les portées accordées et l'expiration", () => {
    const before = Date.now();
    const { expiresAt, ...connection } = standardConnection(
      {
        access_token: "acces-factice",
        refresh_token: "rafraichissement-factice",
        expires_in: 3600,
        scope: "a  b",
        token_type: "Bearer",
      },
      ["demandee"],
    );
    const after = Date.now();
    assert.deepEqual(connection, {
      credentials: {
        accessToken: "acces-factice",
        refreshToken: "rafraichissement-factice",
      },
      scopes: ["a", "b"],
      account: null,
    });
    assert.ok(expiresAt);
    assert.ok(expiresAt.getTime() >= before + 3_600_000);
    assert.ok(expiresAt.getTime() <= after + 3_600_000);
  });

  it("garde les portées demandées si le fournisseur les omet", () => {
    assert.deepEqual(
      standardConnection({ access_token: "acces-factice" }, ["a", "b"]),
      {
        credentials: { accessToken: "acces-factice", refreshToken: null },
        scopes: ["a", "b"],
        expiresAt: null,
        account: null,
      },
    );
  });

  it("refuse une réponse sans jeton d'accès", () => {
    for (const response of [
      {},
      { access_token: "" },
      { access_token: 42 },
      { error: "invalid_grant" },
    ]) {
      assert.throws(() => standardConnection(response, []), TokenResponseError);
    }
  });
});

describe("Services OAuth2", () => {
  it("reconnaît les services de C2 et ceux qui demandent une connexion", () => {
    assert.equal(isServiceId("discord"), true);
    assert.equal(isServiceId("toString"), false);
    assert.equal(isServiceId("inconnu"), false);
    assert.equal(isOAuthService("discord"), true);
    assert.equal(isOAuthService("nasa"), false);
    assert.equal(isOAuthService("weather"), false);
  });
});
