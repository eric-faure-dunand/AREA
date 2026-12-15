import { beforeAll, describe, expect, it } from "vitest";
import { errorMessageKey } from "./errorMessage";
import { initI18n } from "./i18n";

describe("errorMessageKey", () => {
  beforeAll(async () => {
    await initI18n();
  });

  it("uses the translation of a known code", () => {
    expect(errorMessageKey("EMAIL_TAKEN")).toBe("errors.EMAIL_TAKEN");
  });

  it("falls back to a generic message for an unknown code", () => {
    expect(errorMessageKey("SOMETHING_NEW")).toBe("errors.UNKNOWN");
  });
});
