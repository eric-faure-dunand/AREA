import { describe, expect, it } from "vitest";
import en from "./en.json";
import fr from "./fr.json";
import { detectLanguage, isLanguage } from "./i18n";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix === "" ? key : `${prefix}.${key}`),
  );
}

describe("translation files", () => {
  it("define the same keys in French and English", () => {
    expect(flattenKeys(fr).sort()).toEqual(flattenKeys(en).sort());
  });
});

describe("detectLanguage", () => {
  it("keeps the language chosen by the user", () => {
    expect(detectLanguage("fr", ["en-US"])).toBe("fr");
  });

  it("uses the first supported browser language", () => {
    expect(detectLanguage(null, ["de-DE", "fr-FR", "en-US"])).toBe("fr");
  });

  it("falls back to English when nothing is supported", () => {
    expect(detectLanguage("es", ["de-DE"])).toBe("en");
  });
});

describe("isLanguage", () => {
  it("rejects unsupported values", () => {
    expect(isLanguage("de")).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });
});
