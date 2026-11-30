// Tests unitaires : logique métier seule, sans serveur HTTP.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ItemsService } from "./items.service";

describe("ItemsService", () => {
  it("une liste neuve est vide", () => {
    assert.deepEqual(new ItemsService().list(), []);
  });

  it("create attribue des identifiants croissants", () => {
    const service = new ItemsService();
    assert.deepEqual(service.create("a"), { id: 1, name: "a" });
    assert.deepEqual(service.create("b"), { id: 2, name: "b" });
    assert.equal(service.list().length, 2);
  });
});
