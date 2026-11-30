// Tests fonctionnels : requêtes HTTP injectées, sans ouvrir de port.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../src/app.js";

test("GET /items renvoie une liste vide au départ", async () => {
  const res = await buildApp().inject({ method: "GET", url: "/items" });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), []);
});

test("POST /items crée un élément puis GET le renvoie", async () => {
  const app = buildApp();
  const created = await app.inject({ method: "POST", url: "/items", payload: { name: "test" } });
  assert.equal(created.statusCode, 201);
  assert.deepEqual(created.json(), { id: 1, name: "test" });

  const list = await app.inject({ method: "GET", url: "/items" });
  assert.deepEqual(list.json(), [{ id: 1, name: "test" }]);
});

test("POST /items refuse un nom vide", async () => {
  const res = await buildApp().inject({ method: "POST", url: "/items", payload: { name: "" } });
  assert.equal(res.statusCode, 400);
});

test("POST /items refuse un corps sans nom", async () => {
  const res = await buildApp().inject({ method: "POST", url: "/items", payload: {} });
  assert.equal(res.statusCode, 400);
});
