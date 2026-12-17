// Tests unitaires du contrôle de forme des paramètres d'un nœud.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isStringRecord } from "../../../src/workflows/dto/isStringRecord";

describe("isStringRecord", () => {
  it("accepte un objet dont toutes les valeurs sont du texte", () => {
    const withoutPrototype = Object.create(null) as Record<string, string>;
    withoutPrototype.text = "bonjour";
    for (const value of [
      {},
      { text: "{{ trigger.title }}", image_url: "" },
      withoutPrototype,
    ]) {
      assert.equal(isStringRecord(value), true);
    }
  });

  it("refuse une valeur qui n'est pas du texte", () => {
    for (const value of [
      { minutes: 30 },
      { enabled: true },
      { nested: { text: "x" } },
      { list: ["x"] },
      { empty: null },
    ]) {
      assert.equal(isStringRecord(value), false);
    }
  });

  it("refuse ce qui n'est pas un objet simple", () => {
    for (const value of [
      null,
      undefined,
      "texte",
      42,
      ["x"],
      new Date(),
      new Map(),
    ]) {
      assert.equal(isStringRecord(value), false);
    }
  });
});
