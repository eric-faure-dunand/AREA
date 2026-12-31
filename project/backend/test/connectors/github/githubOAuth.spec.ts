import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GITHUB_OAUTH } from "../../../src/connectors/github/githubOAuth";
import { TokenResponseError } from "../../../src/serviceOAuth/oauthProvider";
import { providerContext } from "../providerContext";

const TOKEN = {
  access_token: "ghu_factice",
  expires_in: 28_800,
  refresh_token: "ghr_factice",
  refresh_token_expires_in: 15_897_600,
  scope: "",
  token_type: "bearer",
};

describe("Autorisation GitHub", () => {
  it("utilise PKCE et ne demande aucune portée", () => {
    assert.equal(GITHUB_OAUTH.usesPkce, true);
    assert.equal(GITHUB_OAUTH.authorizationParams, undefined);
  });

  it("garde les deux jetons et lit le login du compte", async () => {
    const { context, fetchJson } = providerContext([{ login: "octocat" }]);
    const toConnection = GITHUB_OAUTH.toConnection;
    assert.ok(toConnection);
    const connection = await toConnection(TOKEN, context);
    assert.deepEqual(connection.credentials, {
      accessToken: "ghu_factice",
      refreshToken: "ghr_factice",
    });
    assert.deepEqual(connection.scopes, []);
    assert.ok(connection.expiresAt);
    assert.equal(connection.account, "octocat");
    assert.deepEqual(fetchJson.mock.calls[0].arguments, [
      "https://api.github.com/user",
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: "Bearer ghu_factice",
          "User-Agent": "AREA",
        },
      },
    ]);
  });

  it("refuse l'erreur renvoyée avec un statut 200, sans appeler l'API", async () => {
    const { context, fetchJson } = providerContext([]);
    await assert.rejects(
      GITHUB_OAUTH.toConnection?.(
        { error: "bad_verification_code" },
        context,
      ) ?? Promise.resolve(),
      TokenResponseError,
    );
    assert.equal(fetchJson.mock.callCount(), 0);
  });
});
