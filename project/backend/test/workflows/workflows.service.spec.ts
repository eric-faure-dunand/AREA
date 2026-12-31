// Vérifie la projection et les erreurs du service sans connexion PostgreSQL.
import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { HttpException } from "@nestjs/common";
import { workflows } from "../../db/schema";
import { ConnectorRegistry } from "../../src/connectors/connectorRegistry";
import { DECLARED_SERVICES } from "../../src/connectors/declaredConnectors";
import { DatabaseService } from "../../src/database/database.service";
import { SaveWorkflowDto } from "../../src/workflows/dto/saveWorkflow.dto";
import { WorkflowsService } from "../../src/workflows/workflows.service";
import { chainWorkflow, mvpWorkflow } from "./workflowExamples";

const USER_ID = "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce";
const WORKFLOW_ID = "5b2f8a8e-3c1d-4f6a-9b7e-2d4c6e8f0a1b";
const UPDATED_AT = new Date("2026-12-28T10:00:00.000Z");
const ROW = {
  id: WORKFLOW_ID,
  name: "Photo de l'espace du jour",
  enabled: false,
  definition: mvpWorkflow(),
  updatedAt: UPDATED_AT,
};

/** Simule `db.insert().values().returning()` et `db.select().from().where()`. */
function serviceWith(result: () => Promise<unknown[]>) {
  const returning = mock.fn<(columns: unknown) => Promise<unknown[]>>(result);
  const values = mock.fn<(row: unknown) => { returning: typeof returning }>(
    () => ({ returning }),
  );
  const insert = mock.fn<(table: unknown) => { values: typeof values }>(() => ({
    values,
  }));
  const where = mock.fn<(filter: unknown) => Promise<unknown[]>>(result);
  const from = mock.fn<(table: unknown) => { where: typeof where }>(() => ({
    where,
  }));
  const select = mock.fn<(columns: unknown) => { from: typeof from }>(() => ({
    from,
  }));
  const database = { db: { insert, select } } as unknown as DatabaseService;
  return {
    service: new WorkflowsService(
      database,
      new ConnectorRegistry(DECLARED_SERVICES),
    ),
    insert,
    values,
    select,
    from,
  };
}

async function expectError(
  call: Promise<unknown>,
  status: number,
  body: { code: string; message: string },
): Promise<void> {
  await assert.rejects(call, (error: unknown) => {
    assert.ok(error instanceof HttpException);
    assert.equal(error.getStatus(), status);
    assert.deepEqual(error.getResponse(), body);
    assert.equal(error.cause, undefined);
    return true;
  });
}

const INPUT = Object.assign(new SaveWorkflowDto(), {
  name: ROW.name,
  definition: mvpWorkflow(),
});
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };
const NO_REACTION = {
  code: "WORKFLOW_INVALID",
  message: "Invalid workflow",
  details: [{ rule: "NO_REACTION" }],
};

describe("WorkflowsService", () => {
  it("enregistre le nom et la définition du compte et renvoie la ligne écrite", async () => {
    const { service, insert, values } = serviceWith(() =>
      Promise.resolve([ROW]),
    );
    const workflow = await service.create(USER_ID, INPUT);

    assert.equal(insert.mock.calls[0].arguments[0], workflows);
    assert.deepEqual(values.mock.calls[0].arguments[0], {
      userId: USER_ID,
      name: ROW.name,
      definition: mvpWorkflow(),
    });
    assert.deepEqual(workflow, { ...ROW, state: "inactive" });
  });

  it("déduit l'état de l'activation", async () => {
    const { service } = serviceWith(() =>
      Promise.resolve([{ ...ROW, enabled: true }]),
    );
    const workflow = await service.get(USER_ID, WORKFLOW_ID);
    assert.equal(workflow.enabled, true);
    assert.equal(workflow.state, "active");
  });

  it("relit un workflow dans la table des workflows", async () => {
    const { service, from } = serviceWith(() => Promise.resolve([ROW]));
    assert.deepEqual(await service.get(USER_ID, WORKFLOW_ID), {
      ...ROW,
      state: "inactive",
    });
    assert.equal(from.mock.calls[0].arguments[0], workflows);
  });

  it("répond WORKFLOW_NOT_FOUND quand aucune ligne ne correspond", async () => {
    const { service } = serviceWith(() => Promise.resolve([]));
    await expectError(service.get(USER_ID, WORKFLOW_ID), 404, {
      code: "WORKFLOW_NOT_FOUND",
      message: "Workflow not found",
    });
  });

  it("masque les erreurs PostgreSQL derrière INTERNAL_ERROR", async () => {
    const { service } = serviceWith(() =>
      Promise.reject(new Error(`postgresql://secret ${USER_ID}`)),
    );
    await expectError(service.create(USER_ID, INPUT), 500, INTERNAL_ERROR);
    await expectError(service.get(USER_ID, WORKFLOW_ID), 500, INTERNAL_ERROR);
  });

  it("refuse une définition invalide avant toute écriture", async () => {
    const { service, insert } = serviceWith(() => Promise.resolve([ROW]));
    const input = Object.assign(new SaveWorkflowDto(), {
      name: ROW.name,
      definition: chainWorkflow(0),
    });
    await expectError(service.create(USER_ID, input), 422, NO_REACTION);
    assert.equal(insert.mock.callCount(), 0);
  });

  it("valide une définition à blanc, sans accès à la base", () => {
    const { service, insert, select } = serviceWith(() =>
      Promise.resolve([ROW]),
    );
    assert.deepEqual(service.validate(mvpWorkflow()), { valid: true });
    assert.throws(
      () => service.validate(chainWorkflow(0)),
      (error: unknown) => {
        assert.ok(error instanceof HttpException);
        assert.equal(error.getStatus(), 422);
        assert.deepEqual(error.getResponse(), NO_REACTION);
        return true;
      },
    );
    assert.equal(insert.mock.callCount() + select.mock.callCount(), 0);
  });

  it("refuse une insertion qui ne renvoie aucune ligne", async () => {
    const { service } = serviceWith(() => Promise.resolve([]));
    await expectError(service.create(USER_ID, INPUT), 500, INTERNAL_ERROR);
  });
});
