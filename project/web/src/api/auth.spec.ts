import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCurrentUser, login, oidcStartUrl, register } from "./auth";
import { jsonResponse, stubFetch } from "./testFetch";

const USER = {
  id: "3f6c1c2e",
  email: "ada@example.com",
  username: "ada",
  identities: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("login", () => {
  it("returns the signed-in user", async () => {
    const calls = stubFetch(() => jsonResponse({ user: USER }));

    const result = await login("ada", "correct horse");

    expect(result).toEqual({ ok: true, data: USER });
    expect(calls[0]).toMatchObject({ method: "POST", path: "/api/auth/login" });
    expect(JSON.parse(calls[0]?.body ?? "")).toEqual({
      identifier: "ada",
      password: "correct horse",
    });
  });

  it("returns the declared error code", async () => {
    stubFetch(() => jsonResponse({ code: "INVALID_CREDENTIALS" }, 401));

    expect(await login("ada", "wrong")).toEqual({
      ok: false,
      code: "INVALID_CREDENTIALS",
    });
  });
});

describe("register", () => {
  it("returns an unknown error when the body has no code", async () => {
    stubFetch(() => jsonResponse({ unexpected: true }, 500));

    const result = await register({
      email: "ada@example.com",
      username: "ada",
      password: "correct horse",
      locale: "fr",
    });

    expect(result).toEqual({ ok: false, code: "UNKNOWN" });
  });
});

describe("fetchCurrentUser", () => {
  it("returns a network error when the server cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );

    expect(await fetchCurrentUser()).toEqual({ ok: false, code: "NETWORK" });
  });
});

describe("oidcStartUrl", () => {
  it("builds the provider start address with a relative return path", () => {
    expect(oidcStartUrl("google", "/workflows")).toBe(
      "http://localhost:3000/api/auth/oidc/google/start?returnTo=%2Fworkflows",
    );
  });
});
