import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { HttpException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { ServiceConnectionsService } from "../../src/serviceConnections/serviceConnections.service";
import {
  AuthorizationRequest,
  AuthorizationRequestsService,
  ConsumedAuthorizationRequest,
} from "../../src/serviceOAuth/authorizationRequests.service";
import { OAuthClient } from "../../src/serviceOAuth/oauthClient";
import { OAuthClientsService } from "../../src/serviceOAuth/oauthClients.service";
import { ObtainedConnection } from "../../src/serviceOAuth/oauthProvider";
import { ServiceOAuthModule } from "../../src/serviceOAuth/serviceOAuth.module";
import { ServiceOAuthService } from "../../src/serviceOAuth/serviceOAuth.service";

const WEB = "https://area.example.test";
const USER_ID = "c0a8012e-7f3b-4c1e-9d2a-5b6e7f8a9b0c";
const SECRET_PATTERN = /^[\w-]{43}$/;
const OBTAINED: ObtainedConnection = {
  credentials: { accessToken: "acces-factice", refreshToken: null },
  scopes: ["portee"],
  expiresAt: null,
  account: null,
};

function request(
  overrides: Partial<ConsumedAuthorizationRequest> = {},
): ConsumedAuthorizationRequest {
  return {
    userId: USER_ID,
    serviceId: "google",
    client: "web",
    returnTo: "/services",
    codeVerifier: "verifieur",
    expired: false,
    ...overrides,
  };
}

async function setup(
  options: {
    usesPkce?: boolean;
    configured?: boolean;
    consumed?: ConsumedAuthorizationRequest;
    webOrigin?: string;
  } = {},
) {
  const client = {
    usesPkce: options.usesPkce ?? true,
    authorizationUrl: mock.fn<OAuthClient["authorizationUrl"]>(
      (state) => `https://fournisseur.example.test/?state=${state}`,
    ),
    obtainConnection: mock.fn<OAuthClient["obtainConnection"]>(() =>
      Promise.resolve(OBTAINED),
    ),
  };
  const find = mock.fn(() =>
    options.configured === false ? undefined : client,
  );
  const create = mock.fn<
    (state: string, input: AuthorizationRequest) => Promise<void>
  >(() => Promise.resolve());
  const consume = mock.fn<
    (state: string) => Promise<ConsumedAuthorizationRequest | undefined>
  >(() => Promise.resolve(options.consumed));
  const replace = mock.fn<ServiceConnectionsService["replace"]>(() =>
    Promise.resolve({ id: "connexion" }),
  );
  const moduleRef = await Test.createTestingModule({
    imports: [ServiceOAuthModule],
  })
    .overrideProvider(ConfigService)
    .useValue(
      new ConfigService({
        WEB_ORIGIN: options.webOrigin ?? WEB,
        NODE_ENV: "production",
      }),
    )
    .overrideProvider(OAuthClientsService)
    .useValue({ find })
    .overrideProvider(AuthorizationRequestsService)
    .useValue({ create, consume })
    .overrideProvider(ServiceConnectionsService)
    .useValue({ replace })
    .compile();
  return {
    service: moduleRef.get(ServiceOAuthService),
    client,
    find,
    create,
    consume,
    replace,
  };
}

function rejectsWith(status: number, code: string) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof HttpException);
    assert.equal(error.getStatus(), status);
    assert.equal((error.getResponse() as { code: string }).code, code);
    return true;
  };
}

describe("ServiceOAuthService.start", () => {
  it("refuse un service inconnu, sans connexion ou non configuré", async () => {
    const { service, create } = await setup({ configured: false });
    const start = (serviceId: string) =>
      service.start({ userId: USER_ID, serviceId, client: "web" });
    await assert.rejects(start("inconnu"), rejectsWith(404, "UNKNOWN_SERVICE"));
    await assert.rejects(
      start("toString"),
      rejectsWith(404, "UNKNOWN_SERVICE"),
    );
    await assert.rejects(
      start("nasa"),
      rejectsWith(409, "CONNECTION_NOT_REQUIRED"),
    );
    await assert.rejects(
      start("weather"),
      rejectsWith(409, "CONNECTION_NOT_REQUIRED"),
    );
    await assert.rejects(
      start("google"),
      rejectsWith(503, "SERVICE_UNAVAILABLE"),
    );
    assert.equal(create.mock.callCount(), 0);
  });

  it("enregistre le ticket avec son vérificateur PKCE et renvoie l'adresse du fournisseur", async () => {
    const { service, client, find, create } = await setup();
    const { authorizationUrl } = await service.start({
      userId: USER_ID,
      serviceId: "google",
      client: "web",
    });
    assert.deepEqual(find.mock.calls[0].arguments, ["google"]);
    const [state, stored] = create.mock.calls[0].arguments;
    assert.match(state, SECRET_PATTERN);
    assert.match(stored.codeVerifier ?? "", SECRET_PATTERN);
    assert.notEqual(stored.codeVerifier, state);
    assert.deepEqual(stored, {
      userId: USER_ID,
      serviceId: "google",
      client: "web",
      returnTo: "/services",
      codeVerifier: stored.codeVerifier,
    });
    assert.deepEqual(client.authorizationUrl.mock.calls[0].arguments, [
      state,
      stored.codeVerifier,
    ]);
    assert.equal(
      authorizationUrl,
      `https://fournisseur.example.test/?state=${state}`,
    );
  });

  it("émet un ticket différent à chaque démarrage", async () => {
    const { service, create } = await setup();
    const input = {
      userId: USER_ID,
      serviceId: "google",
      client: "web",
    } as const;
    await service.start(input);
    await service.start(input);
    const [first, second] = create.mock.calls.map((call) => call.arguments[0]);
    assert.notEqual(first, second);
  });

  it("garde le chemin de retour relatif et refuse une autre origine", async () => {
    const { service, create } = await setup();
    await service.start({
      userId: USER_ID,
      serviceId: "google",
      client: "web",
      returnTo: "/workflows/../services?vue=1#haut",
    });
    assert.equal(
      create.mock.calls[0].arguments[1].returnTo,
      "/services?vue=1#haut",
    );
    for (const returnTo of [
      "//evil.example.test/services",
      "/\\evil.example.test",
      "https://evil.example.test/services",
      "services",
      "",
    ]) {
      await assert.rejects(
        service.start({
          userId: USER_ID,
          serviceId: "google",
          client: "web",
          returnTo,
        }),
        rejectsWith(400, "VALIDATION_ERROR"),
        returnTo,
      );
    }
    assert.equal(create.mock.callCount(), 1);
  });

  it("ignore le chemin web pour le mobile et omet le vérificateur sans PKCE", async () => {
    const { service, client, create } = await setup({ usesPkce: false });
    await service.start({
      userId: USER_ID,
      serviceId: "google",
      client: "mobile",
      returnTo: "//evil.example.test",
    });
    const [state, stored] = create.mock.calls[0].arguments;
    assert.equal(stored.returnTo, null);
    assert.equal(stored.codeVerifier, null);
    assert.deepEqual(client.authorizationUrl.mock.calls[0].arguments, [
      state,
      null,
    ]);
  });

  it("refuse de démarrer une connexion web sans WEB_ORIGIN valide", async () => {
    const { service, create } = await setup({ webOrigin: "http://web.test" });
    await assert.rejects(
      service.start({ userId: USER_ID, serviceId: "google", client: "web" }),
      rejectsWith(500, "INTERNAL_ERROR"),
    );
    assert.equal(create.mock.callCount(), 0);
  });
});

describe("ServiceOAuthService.complete", () => {
  it("renvoie sur la page web des services quand le state est absent ou inconnu", async () => {
    const { service, consume } = await setup();
    const failed = `${WEB}/services?error=CONNECTION_FAILED&service=google`;
    assert.equal(await service.complete("google", { code: "code" }), failed);
    assert.equal(
      await service.complete("google", { code: "code", state: "inconnu" }),
      failed,
    );
    assert.deepEqual(consume.mock.calls[0].arguments, ["inconnu"]);
    assert.equal(
      await service.complete("inconnu", { state: "inconnu" }),
      `${WEB}/services?error=CONNECTION_FAILED`,
    );
    consume.mock.mockImplementation(() => Promise.reject(new Error("base")));
    assert.equal(
      await service.complete("google", { code: "code", state: "etat" }),
      failed,
    );
  });

  it("refuse une demande expirée ou d'un autre service sans échanger le code", async () => {
    for (const [serviceId, consumed] of [
      ["google", request({ expired: true, returnTo: "/workflows" })],
      ["github", request({ returnTo: "/workflows" })],
    ] as const) {
      const { service, client } = await setup({ consumed });
      assert.equal(
        await service.complete(serviceId, { code: "code", state: "etat" }),
        `${WEB}/workflows?error=CONNECTION_FAILED&service=google`,
      );
      assert.equal(client.obtainConnection.mock.callCount(), 0);
    }
  });

  it("signale le refus de l'utilisateur et les autres échecs du fournisseur", async () => {
    const { service, client } = await setup({
      consumed: request({ client: "mobile" }),
    });
    const callback = (callback: { code?: string; error?: string }) =>
      service.complete("google", { state: "etat", ...callback });
    assert.equal(
      await callback({ error: "access_denied" }),
      "area://services/callback?error=ACCESS_DENIED&service=google",
    );
    for (const failure of [
      { error: "server_error", code: "code" },
      { error: "access_denied", code: "code" },
      {},
    ]) {
      const expected =
        failure.error === "access_denied"
          ? "ACCESS_DENIED"
          : "CONNECTION_FAILED";
      assert.equal(
        await callback(failure),
        `area://services/callback?error=${expected}&service=google`,
      );
    }
    assert.equal(client.obtainConnection.mock.callCount(), 0);
  });

  it("enregistre la connexion et revient sur la page web demandée", async () => {
    const { service, client, replace } = await setup({
      consumed: request({ returnTo: "/services?vue=1#haut" }),
    });
    assert.equal(
      await service.complete("google", { code: "code", state: "etat" }),
      `${WEB}/services?vue=1&connected=google#haut`,
    );
    assert.deepEqual(client.obtainConnection.mock.calls[0].arguments, [
      "code",
      "verifieur",
    ]);
    assert.deepEqual(replace.mock.calls[0].arguments, [
      {
        userId: USER_ID,
        serviceId: "google",
        status: "connected",
        ...OBTAINED,
      },
    ]);
  });

  it("revient dans l'application mobile après une connexion réussie", async () => {
    const { service, replace } = await setup({
      consumed: request({ client: "mobile", returnTo: null }),
    });
    assert.equal(
      await service.complete("google", { code: "code", state: "etat" }),
      "area://services/callback?connected=google",
    );
    assert.equal(replace.mock.callCount(), 1);
  });

  it("signale l'échec de l'échange, de l'enregistrement ou d'un service déconfiguré", async () => {
    const failed = `${WEB}/services?error=CONNECTION_FAILED&service=google`;
    const exchange = await setup({ consumed: request() });
    exchange.client.obtainConnection.mock.mockImplementation(() =>
      Promise.reject(new Error("jeton")),
    );
    const storage = await setup({ consumed: request() });
    storage.replace.mock.mockImplementation(() =>
      Promise.reject(new Error("base")),
    );
    const removed = await setup({ consumed: request(), configured: false });
    for (const { service } of [exchange, storage, removed]) {
      assert.equal(
        await service.complete("google", { code: "code", state: "etat" }),
        failed,
      );
    }
    assert.equal(exchange.replace.mock.callCount(), 0);
    assert.equal(removed.replace.mock.callCount(), 0);
  });
});
