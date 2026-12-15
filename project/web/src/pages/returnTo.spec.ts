import { describe, expect, it } from "vitest";
import { safeReturnTo } from "./returnTo";

describe("safeReturnTo", () => {
  it("keeps a path of the application", () => {
    expect(safeReturnTo("/workflows")).toBe("/workflows");
  });

  it("refuses addresses that leave the application", () => {
    expect(safeReturnTo("https://example.com")).toBe("/");
    expect(safeReturnTo("//example.com")).toBe("/");
    expect(safeReturnTo(null)).toBe("/");
  });
});
