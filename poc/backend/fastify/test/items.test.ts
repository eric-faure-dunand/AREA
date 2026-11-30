// Tests unitaires : logique métier seule, sans Fastify.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ItemStore } from "../src/items.js";

test("une liste neuve est vide", () => {
  assert.deepEqual(new ItemStore().list(), []);
});

test("create attribue des identifiants croissants", () => {
  const store = new ItemStore();
  assert.deepEqual(store.create("a"), { id: 1, name: "a" });
  assert.deepEqual(store.create("b"), { id: 2, name: "b" });
  assert.equal(store.list().length, 2);
});
