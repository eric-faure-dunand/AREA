// Tests unitaires : calcul du port d'écoute, sans serveur HTTP.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_PORT, resolveListenPort } from "../src/listenPort";

describe("resolveListenPort", () => {
  it("renvoie le port par défaut (3000) si PORT est absent", () => {
    assert.equal(DEFAULT_PORT, 3000);
    assert.equal(resolveListenPort(undefined), DEFAULT_PORT);
  });

  it("renvoie la valeur de PORT si elle est valide", () => {
    assert.equal(resolveListenPort("8081"), 8081);
    assert.equal(resolveListenPort("1"), 1);
    assert.equal(resolveListenPort("65535"), 65535);
  });

  it("refuse une valeur de PORT invalide", () => {
    for (const rawPort of ["", "abc", "0", "65536", "3000.5", "-1", " 3000"]) {
      assert.throws(() => resolveListenPort(rawPort), /Invalid PORT/);
    }
  });
});
