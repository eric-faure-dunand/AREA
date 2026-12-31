// Vérifie l'enregistrement et la relecture des workflows sur PostgreSQL, par HTTP.
import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { count, eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import request from "supertest";
import type { App } from "supertest/types";
import { users, workflows } from "../../db/schema";
import { AppModule } from "../../src/app.module";
import { SessionAuthenticationService } from "../../src/auth/session/sessionAuthentication.service";
import { ConnectorRegistry } from "../../src/connectors/connectors.module";
import { DatabaseService } from "../../src/database/database.service";
import { WorkflowDefinition } from "../../src/workflows/workflowDefinition";
import { exampleRegistry } from "../connectors/exampleServices";
import { createTestDatabase } from "../db/testDatabase";
import {
  areaWorkflow,
  chainWorkflow,
  finalWorkflow,
  mvpWorkflow,
} from "./workflowExamples";

const WORKFLOW_NOT_FOUND = {
  code: "WORKFLOW_NOT_FOUND",
  message: "Workflow not found",
};
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const NO_REACTION = {
  code: "WORKFLOW_INVALID",
  message: "Invalid workflow",
  details: [{ rule: "NO_REACTION" }],
};

interface WorkflowResponse {
  id: string;
  name: string;
  enabled: boolean;
  state: string;
  definition: WorkflowDefinition;
  updatedAt: string;
}

describe("Enregistrement et relecture des workflows sur PostgreSQL", () => {
  let moduleRef: TestingModule | undefined;
  let app: INestApplication<App> | undefined;
  let database: DatabaseService;
  let alice: string;
  let bob: string;
  // Compte de la session simulée : la persistance est testée sans le cycle des jetons.
  let sessionUserId: string;

  before(async () => {
    const databaseUrl = await createTestDatabase("workflows_test");
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ DATABASE_URL: databaseUrl }))
      // Le Final et l'AREA d'exemple utilisent GitHub et Google, pas encore livrés.
      .overrideProvider(ConnectorRegistry)
      .useValue(exampleRegistry())
      .overrideProvider(SessionAuthenticationService)
      .useValue({
        authenticate: () =>
          Promise.resolve({ userId: sessionUserId, sessionId: randomUUID() }),
      })
      .compile();
    database = moduleRef.get(DatabaseService);
    await migrate(database.db, { migrationsFolder: "db/migrations" });
    const accounts = await database.db
      .insert(users)
      .values(
        ["alice", "bob"].map((username) => ({
          email: `${username}@example.test`,
          username,
          passwordHash: "hash-factice",
          confirmed: true,
        })),
      )
      .returning({ id: users.id });
    [alice, bob] = accounts.map((account) => account.id);
    sessionUserId = alice;
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await (app ?? moduleRef)?.close();
  });

  function server() {
    assert.ok(app);
    return request(app.getHttpServer());
  }

  async function save(
    name: string,
    definition: WorkflowDefinition,
  ): Promise<WorkflowResponse> {
    const response = await server()
      .post("/api/workflows")
      .send({ name, definition })
      .expect(201);
    return response.body as WorkflowResponse;
  }

  async function read(id: string): Promise<WorkflowResponse> {
    const response = await server().get(`/api/workflows/${id}`).expect(200);
    return response.body as WorkflowResponse;
  }

  it("relit à l'identique les workflows du MVP, du Final, une AREA et 500 réactions", async () => {
    for (const definition of [
      mvpWorkflow(),
      finalWorkflow(),
      areaWorkflow(),
      chainWorkflow(500),
    ]) {
      const created = await save("  Workflow relu  ", definition);
      assert.deepEqual(created.definition, definition);
      assert.equal(created.name, "Workflow relu");
      assert.equal(created.enabled, false);
      assert.equal(created.state, "inactive");
      assert.equal(
        new Date(created.updatedAt).toISOString(),
        created.updatedAt,
      );

      assert.deepEqual(await read(created.id), created);
    }
  });

  it("stocke la définition dans une seule ligne du compte, en document JSONB", async () => {
    const created = await save("Photo de l'espace du jour", mvpWorkflow());
    const rows = await database.db
      .select({
        userId: workflows.userId,
        definition: workflows.definition,
        type: sql<string>`jsonb_typeof(${workflows.definition})`,
      })
      .from(workflows)
      .where(eq(workflows.id, created.id));
    assert.deepEqual(rows, [
      { userId: alice, definition: mvpWorkflow(), type: "object" },
    ]);
  });

  it("ne relit pas le workflow d'un autre compte ni un identifiant inconnu", async () => {
    const created = await save("Workflow d'Alice", mvpWorkflow());
    sessionUserId = bob;
    try {
      for (const id of [created.id, randomUUID()]) {
        await server()
          .get(`/api/workflows/${id}`)
          .expect(404)
          .expect(WORKFLOW_NOT_FOUND);
      }
    } finally {
      sessionUserId = alice;
    }
    assert.equal((await read(created.id)).name, "Workflow d'Alice");
  });

  async function workflowCount(): Promise<number> {
    const [{ total }] = await database.db
      .select({ total: count() })
      .from(workflows);
    return total;
  }

  it("refuse en 422 un contenu invalide sans rien enregistrer", async () => {
    const before = await workflowCount();
    const duplicated = chainWorkflow(2);
    duplicated.reactions[1].id = "node_1";
    await server()
      .post("/api/workflows")
      .send({ name: "Workflow", definition: chainWorkflow(0) })
      .expect(422)
      .expect(NO_REACTION);
    await server()
      .post("/api/workflows")
      .send({ name: "Workflow", definition: duplicated })
      .expect(422)
      .expect({
        code: "WORKFLOW_INVALID",
        message: "Invalid workflow",
        details: [{ nodeId: "node_1", rule: "DUPLICATE_NODE_ID" }],
      });
    assert.equal(await workflowCount(), before);
  });

  it("refuse en 422 un composant inconnu ou du mauvais genre", async () => {
    const before = await workflowCount();
    const unknown = areaWorkflow();
    unknown.trigger.component = "github_star_added";
    const wrongKind = areaWorkflow();
    wrongKind.reactions[0].component = "nasa_apod_published";
    const cases: [WorkflowDefinition, string, string][] = [
      [unknown, "trigger", "UNKNOWN_COMPONENT"],
      [wrongKind, "node_1", "WRONG_COMPONENT_KIND"],
    ];
    for (const [definition, nodeId, rule] of cases) {
      await server()
        .post("/api/workflows")
        .send({ name: "Workflow", definition })
        .expect(422)
        .expect({
          code: "WORKFLOW_INVALID",
          message: "Invalid workflow",
          details: [{ nodeId, rule }],
        });
    }
    assert.equal(await workflowCount(), before);
  });

  it("valide à blanc avec les règles de l'enregistrement, sans rien écrire", async () => {
    const before = await workflowCount();
    await server()
      .post("/api/workflows/validate")
      .send({ definition: finalWorkflow() })
      .expect(200)
      .expect({ valid: true });
    await server()
      .post("/api/workflows/validate")
      .send({ definition: chainWorkflow(0) })
      .expect(422)
      .expect(NO_REACTION);
    await server()
      .post("/api/workflows/validate")
      .send({ definition: { ...mvpWorkflow(), version: 2 } })
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(await workflowCount(), before);
  });

  it("n'enregistre rien quand le corps est refusé", async () => {
    const before = await workflowCount();
    for (const body of [
      { name: "", definition: mvpWorkflow() },
      { name: "Workflow", definition: { ...mvpWorkflow(), version: 2 } },
      { name: "Workflow", definition: mvpWorkflow(), enabled: true },
    ]) {
      await server()
        .post("/api/workflows")
        .send(body)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    assert.equal(await workflowCount(), before);
  });
});
