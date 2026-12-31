import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GOOGLE_OAUTH } from "../../../src/connectors/google/googleOAuth";
import { providerContext } from "../providerContext";

const GMAIL_READONLY = "https://www.googleapis.com/auth/gmail.readonly";
const GMAIL_SEND = "https://www.googleapis.com/auth/gmail.send";

function token(scope: string) {
  return {
    access_token: "acces-google",
    refresh_token: "rafraichissement-google",
    expires_in: 3599,
    scope,
    token_type: "Bearer",
  };
}

describe("Autorisation Google", () => {
  it("demande l'accès hors ligne avec PKCE", () => {
    assert.equal(GOOGLE_OAUTH.usesPkce, true);
    assert.deepEqual(GOOGLE_OAUTH.authorizationParams, {
      access_type: "offline",
      prompt: "consent",
    });
  });

  it("lit l'adresse Gmail quand la lecture des mails est accordée", async () => {
    const { context, fetchJson } = providerContext([
      { emailAddress: "alice@example.test", messagesTotal: 3 },
    ]);
    const connection = await GOOGLE_OAUTH.toConnection?.(
      token(`${GMAIL_READONLY} ${GMAIL_SEND}`),
      context,
    );
    assert.equal(connection?.account, "alice@example.test");
    assert.deepEqual(connection.credentials, {
      accessToken: "acces-google",
      refreshToken: "rafraichissement-google",
    });
    assert.deepEqual(connection.scopes, [GMAIL_READONLY, GMAIL_SEND]);
    assert.deepEqual(fetchJson.mock.calls[0].arguments, [
      "https://gmail.googleapis.com/gmail/v1/users/me/profile",
      { headers: { Authorization: "Bearer acces-google" } },
    ]);
  });

  it("n'appelle pas Gmail si l'utilisateur a refusé la lecture des mails", async () => {
    const { context, fetchJson } = providerContext([]);
    const connection = await GOOGLE_OAUTH.toConnection?.(
      token(GMAIL_SEND),
      context,
    );
    assert.equal(connection?.account, null);
    assert.equal(fetchJson.mock.callCount(), 0);
  });
});
