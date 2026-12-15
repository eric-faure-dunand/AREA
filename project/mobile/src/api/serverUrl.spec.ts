import { isValidServerUrl, normalizeServerUrl } from "./serverUrl";

describe("isValidServerUrl", () => {
  it.each([
    "http://192.168.1.10:8080",
    "https://area.example.com",
    "http://localhost:8080/",
    "  http://10.0.2.2:8080  ",
  ])("accepts %s", (text) => {
    expect(isValidServerUrl(text)).toBe(true);
  });

  it.each([
    "",
    "192.168.1.10:8080",
    "ftp://area.example.com",
    "http://",
    "http://area example.com",
    "http://area.example.com:port",
  ])("rejects %p", (text) => {
    expect(isValidServerUrl(text)).toBe(false);
  });
});

describe("normalizeServerUrl", () => {
  it("removes surrounding spaces and trailing slashes", () => {
    expect(normalizeServerUrl("  http://localhost:8080//  ")).toBe(
      "http://localhost:8080",
    );
  });
});
