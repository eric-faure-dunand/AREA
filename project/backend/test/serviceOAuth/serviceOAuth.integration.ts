// Flux OAuth2 de connexion d'un service sur PostgreSQL, avec un fournisseur
// simulé en HTTP local qui vérifie le secret du client et le vérificateur PKCE.
import "reflect-metadata";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { createServer, Server } from "node:http";
import { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import request from "supertest";
import type { App } from "supertest/types";
import {
  serviceAuthorizationRequests,
  serviceConnections,
  users,
} from "../../db/schema";
import { AppModule } from "../../src/app.module";
import { ConnectorRegistry } from "../../src/connectors/connectors.module";
import { DatabaseService } from "../../src/database/database.service";
import { ServiceConnectionsService } from "../../src/serviceConnections/serviceConnections.service";
import {
  OAUTH_PROVIDERS,
  OAuthProvider,
} from "../../src/serviceOAuth/oauthProvider";
import { ServiceOAuthService } from "../../src/serviceOAuth/serviceOAuth.service";
import { exampleRegistry } from "../connectors/exampleServices";
import { createTestDatabase } from "../db/testDatabase";

const WEB = "http://web.example.test";
const API = "http://api.example.test";
const REDIRECT_URI = `${API}/api/services/google/callback`;
const VALID_CODE = "code-valide";
const FAILED = `${WEB}/services?error=CONNECTION_FAILED&service=google`;

/** Fournisseur simulé : il n'accepte le code qu'avec le bon vérificateur. */
class FakeProvider {
  readonly challenges = new Set<string>();
  exchanges = 0;
  private server?: Server;
  private origin = "";

  async listen(): Promise<void> {
    this.server = createServer((incoming, response) => {
      let body = "";
      incoming.on("data", (chunk: Buffer) => (body += chunk.toString()));
      incoming.on("end", () => {
        this.exchanges += 1;
        const isAccepted = this.isAccepted(
          incoming.method,
          incoming.headers.accept,
          new URLSearchParams(body),
        );
        response.writeHead(isAccepted ? 200 : 400, {
          "Content-Type": "application/json",
        });
        response.end(
          JSON.stringify(
            isAccepted
              ? {
                  access_token: "acces-google",
                  refresh_token: "rafraichissement-google",
                  expires_in: 3600,
                  scope: "https://www.googleapis.com/auth/gmail.send",
                  token_type: "Bearer",
                }
              : { error: "invalid_grant" },
          ),
        );
      });
    });
    await new Promise<void>((resolve) => {
      this.server?.listen(0, "127.0.0.1", resolve);
    });
    const { port } = this.server.address() as AddressInfo;
    this.origin = `http://127.0.0.1:${String(port)}`;
  }

  private isAccepted(
    method: string | undefined,
    accept: string | undefined,
    form: URLSearchParams,
  ): boolean {
    const expected = {
      grant_type: "authorization_code",
      code: VALID_CODE,
      redirect_uri: REDIRECT_URI,
      client_id: "client-google",
      client_secret: "secret-google",
    };
    const challenge = createHash("sha256")
      .update(form.get("code_verifier") ?? "")
      .digest("base64url");
    return (
      method === "POST" &&
      accept === "application/json" &&
      Object.entries(expected).every(
        ([name, value]) => form.get(name) === value,
      ) &&
      this.challenges.has(challenge)
    );
  }

  declaration(): OAuthProvider {
    return {
      serviceId: "google",
      authorizationUrl: `${this.origin}/autoriser`,
      tokenUrl: `${this.origin}/jeton`,
      usesPkce: true,
    };
  }

  async close(): Promise<void> {
    await new Promise((resolve) => this.server?.close(resolve));
  }
}

describe("Connexion OAuth2 d'un service sur PostgreSQL", () => {
  const provider = new FakeProvider();
  let moduleRef: TestingModule | undefined;
  let app: INestApplication<App> | undefined;
  let database: DatabaseService;
  let oauth: ServiceOAuthService;

  before(async () => {
    await provider.listen();
    const databaseUrl = await createTestDatabase("service_oauth_test");
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          DATABASE_URL: databaseUrl,
          WEB_ORIGIN: WEB,
          SERVER_PUBLIC_URL: API,
          GOOGLE_OAUTH_CLIENT_ID: "client-google",
          GOOGLE_OAUTH_CLIENT_SECRET: "secret-google",
          TOKEN_ENCRYPTION_KEYS: `k1:${randomBytes(32).toString("base64url")}`,
          TOKEN_ENCRYPTION_ACTIVE_KEY: "k1",
        }),
      )
      // Google n'est pas encore livré : le registre d'exemple le déclare.
      .overrideProvider(ConnectorRegistry)
      .useValue(exampleRegistry())
      .overrideProvider(OAUTH_PROVIDERS)
      .useValue([provider.declaration()])
      .compile();
    database = moduleRef.get(DatabaseService);
    oauth = moduleRef.get(ServiceOAuthService);
    await migrate(database.db, { migrationsFolder: "db/migrations" });
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await (app ?? moduleRef)?.close();
    await provider.close();
  });

  function server() {
    assert.ok(app);
    return request(app.getHttpServer());
  }

  async function createUser(username: string): Promise<string> {
    const [user] = await database.db
      .insert(users)
      .values({ username, email: `${username}@example.test` })
      .returning({ id: users.id });
    return user.id;
  }

  /** Démarre une connexion et renvoie le `state` reçu par le fournisseur. */
  async function start(
    userId: string,
    client: "web" | "mobile" = "web",
  ): Promise<string> {
    const { authorizationUrl } = await oauth.start({
      userId,
      serviceId: "google",
      client,
      returnTo: "/services",
    });
    const params = new URL(authorizationUrl).searchParams;
    provider.challenges.add(params.get("code_challenge") ?? "");
    const state = params.get("state");
    assert.ok(state);
    return state;
  }

  async function callback(query: Record<string, string | string[]>) {
    const response = await server()
      .get("/api/services/google/callback")
      .query(query)
      .expect(302);
    return response;
  }

  function pendingRequests(userId: string) {
    return database.db
      .select()
      .from(serviceAuthorizationRequests)
      .where(eq(serviceAuthorizationRequests.userId, userId));
  }

  it("connecte le service de bout en bout et ne stocke que l'empreinte du ticket", async () => {
    const userId = await createUser("alice");
    const state = await start(userId);
    const [pending] = await pendingRequests(userId);
    assert.equal(
      pending.stateHash,
      createHash("sha256").update(state).digest("hex"),
    );
    assert.match(pending.codeVerifierEncrypted ?? "", /^v1:k1:/);
    assert.ok(!JSON.stringify(pending).includes(state));
    assert.equal(
      pending.expiresAt.getTime() - pending.createdAt.getTime() >= 599_000,
      true,
    );

    // Le fournisseur ajoute ses propres paramètres au retour.
    const response = await callback({
      code: VALID_CODE,
      state,
      scope: "https://www.googleapis.com/auth/gmail.send",
      authuser: "0",
    });
    assert.equal(response.headers.location, `${WEB}/services?connected=google`);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(response.headers["referrer-policy"], "no-referrer");
    assert.deepEqual(await pendingRequests(userId), []);

    const connections = moduleRef?.get(ServiceConnectionsService);
    assert.deepEqual(await connections?.find(userId, "google"), {
      status: "connected",
      credentials: {
        accessToken: "acces-google",
        refreshToken: "rafraichissement-google",
        webhookUrl: null,
      },
    });
    const [stored] = await database.db
      .select()
      .from(serviceConnections)
      .where(eq(serviceConnections.userId, userId));
    assert.deepEqual(stored.scopes, [
      "https://www.googleapis.com/auth/gmail.send",
    ]);
    assert.ok(stored.expiresAt && stored.expiresAt.getTime() > Date.now());
  });

  it("refuse un ticket réutilisé, absent ou répété sans appeler le fournisseur", async () => {
    const userId = await createUser("bob");
    const state = await start(userId);
    await callback({ code: VALID_CODE, state });
    const exchanges = provider.exchanges;
    const queries: Record<string, string | string[]>[] = [
      { code: VALID_CODE, state },
      { code: VALID_CODE },
      { code: VALID_CODE, state: [state, state] },
    ];
    for (const query of queries) {
      const response = await callback(query);
      assert.equal(response.headers.location, FAILED);
    }
    assert.equal(provider.exchanges, exchanges);
  });

  it("refuse un ticket expiré et le supprime", async () => {
    const userId = await createUser("carol");
    const state = await start(userId);
    await database.db
      .update(serviceAuthorizationRequests)
      .set({ expiresAt: sql`clock_timestamp() - interval '1 second'` })
      .where(eq(serviceAuthorizationRequests.userId, userId));
    const exchanges = provider.exchanges;
    const response = await callback({ code: VALID_CODE, state });
    assert.equal(response.headers.location, FAILED);
    assert.equal(provider.exchanges, exchanges);
    assert.deepEqual(await pendingRequests(userId), []);
  });

  it("revient dans l'application mobile avec le refus de l'utilisateur", async () => {
    const userId = await createUser("dave");
    const state = await start(userId, "mobile");
    const response = await callback({ error: "access_denied", state });
    assert.equal(
      response.headers.location,
      "area://services/callback?error=ACCESS_DENIED&service=google",
    );
  });

  it("ne crée aucune connexion quand le fournisseur refuse le code", async () => {
    const userId = await createUser("erin");
    const state = await start(userId);
    const response = await callback({ code: "code-invalide", state });
    assert.equal(response.headers.location, FAILED);
    assert.deepEqual(
      await database.db
        .select()
        .from(serviceConnections)
        .where(eq(serviceConnections.userId, userId)),
      [],
    );
  });

  it("purge les demandes expirées au démarrage suivant et supprime les demandes avec le compte", async () => {
    const frank = await createUser("frank");
    const grace = await createUser("grace");
    await start(frank);
    await database.db
      .update(serviceAuthorizationRequests)
      .set({ expiresAt: sql`clock_timestamp() - interval '1 second'` })
      .where(eq(serviceAuthorizationRequests.userId, frank));
    await start(grace);
    assert.deepEqual(await pendingRequests(frank), []);
    assert.equal((await pendingRequests(grace)).length, 1);
    await database.db.delete(users).where(eq(users.id, grace));
    assert.deepEqual(await pendingRequests(grace), []);
  });
});
