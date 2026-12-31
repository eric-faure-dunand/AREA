import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePublicOrigin } from "../../src/common/config/publicOrigin";

describe("parsePublicOrigin", () => {
  it("renvoie l'origine HTTPS, avec ou sans barre finale", () => {
    assert.equal(
      parsePublicOrigin("https://area.example.test", true),
      "https://area.example.test",
    );
    assert.equal(
      parsePublicOrigin("https://area.example.test:8443/", true),
      "https://area.example.test:8443",
    );
  });

  it("accepte HTTP hors production seulement", () => {
    assert.equal(
      parsePublicOrigin("http://localhost:8081", false),
      "http://localhost:8081",
    );
    assert.equal(parsePublicOrigin("http://localhost:8081", true), null);
  });

  it("refuse une valeur absente, un chemin, une requête ou un autre schéma", () => {
    for (const configured of [
      undefined,
      "",
      42,
      "area.example.test",
      "https://area.example.test/app",
      "https://area.example.test/?a=1",
      "https://user@area.example.test",
      "ftp://area.example.test",
    ]) {
      assert.equal(
        parsePublicOrigin(configured, false),
        null,
        String(configured),
      );
    }
  });
});
