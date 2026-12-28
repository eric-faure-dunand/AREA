// Vérifie les routes des workflows sans PostgreSQL : session, validation, réponses.
import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import {
  INestApplication,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { SessionAuthenticationService } from "../../src/auth/session/sessionAuthentication.service";
import { SaveWorkflowDto } from "../../src/workflows/dto/saveWorkflow.dto";
import { WorkflowsService } from "../../src/workflows/workflows.service";
import { mvpWorkflow } from "./workflowExamples";

const USER_ID = "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce";
const WORKFLOW_ID = "5b2f8a8e-3c1d-4f6a-9b7e-2d4c6e8f0a1b";
const UPDATED_AT = new Date("2026-12-28T10:00:00.000Z");
const WORKFLOW = {
  id: WORKFLOW_ID,
  name: "Photo de l'espace du jour",
  enabled: false,
  state: "inactive" as const,
  definition: mvpWorkflow(),
  updatedAt: UPDATED_AT,
};
const RESPONSE = { ...WORKFLOW, updatedAt: UPDATED_AT.toISOString() };
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const UNAUTHENTICATED = { code: "UNAUTHENTICATED", message: "Unauthenticated" };
const WORKFLOW_NOT_FOUND = {
  code: "WORKFLOW_NOT_FOUND",
  message: "Workflow not found",
};

describe("Routes /api/workflows", () => {
  let app: INestApplication<App>;
  const create = mock.fn<WorkflowsService["create"]>(() =>
    Promise.resolve(WORKFLOW),
  );
  const get = mock.fn<WorkflowsService["get"]>(() => Promise.resolve(WORKFLOW));
  const authenticate = mock.fn<SessionAuthenticationService["authenticate"]>(
    () =>
      Promise.resolve({
        userId: USER_ID,
        sessionId: "68a6e931-f0e5-4e31-b165-d03b1f332ffa",
      }),
  );

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(WorkflowsService)
      .useValue({ create, get })
      .overrideProvider(SessionAuthenticationService)
      .useValue({ authenticate })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  beforeEach(() => {
    for (const method of [create, get, authenticate]) {
      method.mock.resetCalls();
    }
  });

  it("crée le workflow du compte de la session et répond 201", async () => {
    await request(app.getHttpServer())
      .post("/api/workflows")
      .send({ name: `  ${WORKFLOW.name}  `, definition: mvpWorkflow() })
      .expect(201)
      .expect("Cache-Control", "no-store")
      .expect(RESPONSE);

    const [userId, input] = create.mock.calls[0].arguments;
    assert.equal(userId, USER_ID);
    assert.ok(input instanceof SaveWorkflowDto);
    assert.equal(input.name, WORKFLOW.name);
    assert.deepEqual(
      JSON.parse(JSON.stringify(input.definition)),
      mvpWorkflow(),
    );
  });

  it("refuse un corps mal formé sans appeler le service", async () => {
    for (const body of [
      {},
      { name: "", definition: mvpWorkflow() },
      { name: "Workflow", definition: { ...mvpWorkflow(), condition: [] } },
      { name: "Workflow", definition: mvpWorkflow(), enabled: true },
    ]) {
      await request(app.getHttpServer())
        .post("/api/workflows")
        .send(body)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    assert.equal(create.mock.callCount(), 0);
  });

  it("relit le workflow demandé pour le compte de la session", async () => {
    await request(app.getHttpServer())
      .get(`/api/workflows/${WORKFLOW_ID}`)
      .expect(200)
      .expect("Cache-Control", "no-store")
      .expect(RESPONSE);
    assert.deepEqual(get.mock.calls[0].arguments, [USER_ID, WORKFLOW_ID]);
  });

  it("refuse un identifiant mal formé sans appeler le service", async () => {
    for (const id of ["inconnu", "1", `${WORKFLOW_ID}x`]) {
      await request(app.getHttpServer())
        .get(`/api/workflows/${id}`)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    assert.equal(get.mock.callCount(), 0);
  });

  it("transmet WORKFLOW_NOT_FOUND", async () => {
    get.mock.mockImplementationOnce(() =>
      Promise.reject(new NotFoundException(WORKFLOW_NOT_FOUND)),
    );
    await request(app.getHttpServer())
      .get(`/api/workflows/${WORKFLOW_ID}`)
      .expect(404)
      .expect(WORKFLOW_NOT_FOUND);
  });

  it("exige une session sur les deux routes", async () => {
    const rejectSession = () =>
      Promise.reject(new UnauthorizedException(UNAUTHENTICATED));
    authenticate.mock.mockImplementationOnce(rejectSession);
    await request(app.getHttpServer())
      .post("/api/workflows")
      .send({ name: "Workflow", definition: mvpWorkflow() })
      .expect(401)
      .expect(UNAUTHENTICATED);
    authenticate.mock.mockImplementationOnce(rejectSession);
    await request(app.getHttpServer())
      .get(`/api/workflows/${WORKFLOW_ID}`)
      .expect(401)
      .expect(UNAUTHENTICATED);
    assert.equal(create.mock.callCount(), 0);
    assert.equal(get.mock.callCount(), 0);
  });
});
