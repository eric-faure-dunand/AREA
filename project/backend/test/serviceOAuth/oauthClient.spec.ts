import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { afterEach, describe, it, mock } from "node:test";
import { fetchJson, OAuthClient } from "../../src/serviceOAuth/oauthClient";
import {
  OAuthProvider,
  TokenResponseError,
} from "../../src/serviceOAuth/oauthProvider";

const PROVIDER: OAuthProvider = {
  serviceId: "google",
  authorizationUrl: "https://fournisseur.example.test/autoriser?fixe=1",
  tokenUrl: "https://fournisseur.example.test/jeton",
  usesPkce: true,
  authorizationParams: { access_type: "offline", state: "ecrase" },
};
const SETTINGS = {
  clientId: "client-factice",
  clientSecret: "secret-factice",
  redirectUri: "https://api.example.test/api/services/google/callback",
  scopes: ["portee-a", "portee-b"],
};

function respond(body: unknown, status = 200) {
  return mock.method(globalThis, "fetch", () =>
    Promise.resolve(Response.json(body, { status })),
  );
}

describe("OAuthClient", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("construit l'adresse d'autorisation avec le défi PKCE S256", () => {
    const client = new OAuthClient(PROVIDER, SETTINGS);
    const url = new URL(client.authorizationUrl("etat-factice", "verifieur"));
    assert.equal(client.usesPkce, true);
    assert.equal(
      url.origin + url.pathname,
      "https://fournisseur.example.test/autoriser",
    );
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      fixe: "1",
      access_type: "offline",
      state: "etat-factice",
      response_type: "code",
      client_id: "client-factice",
      redirect_uri: SETTINGS.redirectUri,
      scope: "portee-a portee-b",
      code_challenge: createHash("sha256")
        .update("verifieur")
        .digest("base64url"),
      code_challenge_method: "S256",
    });
  });

  it("omet PKCE et scope quand ils ne s'appliquent pas", () => {
    const client = new OAuthClient(
      { ...PROVIDER, usesPkce: false, authorizationParams: undefined },
      { ...SETTINGS, scopes: [] },
    );
    const url = new URL(client.authorizationUrl("etat-factice", null));
    assert.equal(client.usesPkce, false);
    assert.deepEqual([...url.searchParams.keys()].sort(), [
      "client_id",
      "fixe",
      "redirect_uri",
      "response_type",
      "state",
    ]);
  });

  it("échange le code avec le secret du client et le vérificateur", async () => {
    const fetch = respond({ access_token: "acces-factice" });
    const client = new OAuthClient(PROVIDER, SETTINGS);
    const obtained = await client.obtainConnection("code-factice", "verifieur");
    assert.deepEqual(obtained.credentials, {
      accessToken: "acces-factice",
      refreshToken: null,
    });
    assert.deepEqual(obtained.scopes, SETTINGS.scopes);
    const [url, init] = fetch.mock.calls[0].arguments;
    assert.equal(url, PROVIDER.tokenUrl);
    assert.equal(init?.method, "POST");
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    assert.deepEqual(init.headers, { Accept: "application/json" });
    assert.ok(init.body instanceof URLSearchParams);
    assert.deepEqual(Object.fromEntries(init.body), {
      grant_type: "authorization_code",
      code: "code-factice",
      redirect_uri: SETTINGS.redirectUri,
      client_id: "client-factice",
      client_secret: "secret-factice",
      code_verifier: "verifieur",
    });
  });

  it("n'envoie pas de vérificateur sans PKCE", async () => {
    const fetch = respond({ access_token: "acces-factice" });
    await new OAuthClient(PROVIDER, SETTINGS).obtainConnection("code", null);
    const body = fetch.mock.calls[0].arguments[1]?.body;
    assert.ok(body instanceof URLSearchParams);
    assert.equal(body.has("code_verifier"), false);
  });

  it("remet la réponse et le contexte à la lecture propre au fournisseur", async () => {
    respond({ webhook: { url: "https://discord.example.test/webhook" } });
    const toConnection = mock.fn<NonNullable<OAuthProvider["toConnection"]>>(
      () =>
        Promise.resolve({
          credentials: { webhookUrl: "https://discord.example.test/webhook" },
          scopes: ["webhook.incoming"],
          expiresAt: null,
          account: "Salon",
        }),
    );
    const client = new OAuthClient({ ...PROVIDER, toConnection }, SETTINGS);
    const obtained = await client.obtainConnection("code", null);
    assert.equal(obtained.account, "Salon");
    const [response, context] = toConnection.mock.calls[0].arguments;
    assert.deepEqual(response, {
      webhook: { url: "https://discord.example.test/webhook" },
    });
    assert.deepEqual(context.requestedScopes, SETTINGS.scopes);
    assert.equal(context.clientId, "client-factice");
    assert.equal(context.clientSecret, "secret-factice");
    assert.equal(context.fetchJson, fetchJson);
  });

  it("sépare les portées avec le séparateur du fournisseur", () => {
    const client = new OAuthClient(
      { ...PROVIDER, scopeSeparator: "," },
      SETTINGS,
    );
    const url = new URL(client.authorizationUrl("etat", null));
    assert.equal(url.searchParams.get("scope"), "portee-a,portee-b");
  });

  it("refuse une réponse en erreur, non JSON ou qui n'est pas un objet", async () => {
    const client = new OAuthClient(PROVIDER, SETTINGS);
    for (const [body, status] of [
      [{ access_token: "acces-factice" }, 400],
      [["access_token"], 200],
      [null, 200],
    ] as const) {
      respond(body, status);
      await assert.rejects(
        client.obtainConnection("code", null),
        TokenResponseError,
      );
      mock.restoreAll();
    }
    mock.method(globalThis, "fetch", () =>
      Promise.resolve(new Response("<html>", { status: 200 })),
    );
    await assert.rejects(client.obtainConnection("code", null), SyntaxError);
  });
});

describe("fetchJson", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("fait un GET JSON par défaut et garde les en-têtes du fournisseur", async () => {
    const fetch = respond({ login: "octocat" });
    assert.deepEqual(
      await fetchJson("https://api.example.test/user", {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "AREA",
        },
      }),
      { login: "octocat" },
    );
    const [url, init] = fetch.mock.calls[0].arguments;
    assert.equal(url, "https://api.example.test/user");
    assert.equal(init?.method, "GET");
    assert.equal(init.body, undefined);
    assert.deepEqual(init.headers, {
      Accept: "application/vnd.github+json",
      "User-Agent": "AREA",
    });
  });

  it("refuse une réponse en erreur", async () => {
    respond({ error: "bad_verification_code" }, 401);
    await assert.rejects(
      fetchJson("https://api.example.test/user"),
      TokenResponseError,
    );
  });
});
