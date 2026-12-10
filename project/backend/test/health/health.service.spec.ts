// Tests unitaires : logique du service seule, sans serveur HTTP.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HealthService } from "../../src/health/health.service";

describe("HealthService", () => {
  it("renvoie le statut ok", () => {
    assert.deepEqual(new HealthService().getStatus(), { status: "ok" });
  });
});
