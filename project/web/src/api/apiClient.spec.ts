import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithSessionRefresh, onSessionExpired } from "./apiClient";
import { emptyResponse, jsonResponse, stubFetch } from "./testFetch";

const ME_URL = "http://localhost:3000/api/me";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchWithSessionRefresh", () => {
  it("returns successful responses untouched", async () => {
    const calls = stubFetch(() => jsonResponse({ id: "1" }));

    const response = await fetchWithSessionRefresh(new Request(ME_URL));

    expect(response.status).toBe(200);
    expect(calls).toHaveLength(1);
  });
});

describe("fetchWithSessionRefresh after a 401", () => {
  it("refreshes the session once and replays the request", async () => {
    let meCalls = 0;
    const calls = stubFetch(({ path }) => {
      if (path === "/api/auth/token") {
        return emptyResponse();
      }
      meCalls += 1;
      return meCalls === 1
        ? jsonResponse({ code: "UNAUTHENTICATED" }, 401)
        : jsonResponse({ id: "1" });
    });

    const response = await fetchWithSessionRefresh(new Request(ME_URL));

    expect(response.status).toBe(200);
    expect(calls.map(({ path }) => path)).toEqual([
      "/api/me",
      "/api/auth/token",
      "/api/me",
    ]);
  });

  it("reports an expired session when the refresh is refused", async () => {
    stubFetch(({ path }) =>
      path === "/api/auth/token"
        ? jsonResponse({ code: "SESSION_EXPIRED" }, 401)
        : jsonResponse({ code: "UNAUTHENTICATED" }, 401),
    );
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);

    const response = await fetchWithSessionRefresh(new Request(ME_URL));
    unsubscribe();

    expect(response.status).toBe(401);
    expect(listener).toHaveBeenCalledOnce();
  });
});

describe("fetchWithSessionRefresh with simultaneous 401 responses", () => {
  it("shares one refresh between the requests, then allows a new one", async () => {
    let isExpired = true;
    const calls = stubFetch(({ path }) => {
      if (path === "/api/auth/token") {
        isExpired = false;
        return emptyResponse();
      }
      return isExpired
        ? jsonResponse({ code: "UNAUTHENTICATED" }, 401)
        : jsonResponse({ id: "1" });
    });
    const refreshCount = () =>
      calls.filter(({ path }) => path === "/api/auth/token").length;

    const responses = await Promise.all([
      fetchWithSessionRefresh(new Request(ME_URL)),
      fetchWithSessionRefresh(new Request(ME_URL)),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    expect(refreshCount()).toBe(1);

    isExpired = true;
    await fetchWithSessionRefresh(new Request(ME_URL));
    expect(refreshCount()).toBe(2);
  });
});

describe("fetchWithSessionRefresh on authentication routes", () => {
  it("never refreshes after a failed authentication route", async () => {
    const calls = stubFetch(() =>
      jsonResponse({ code: "INVALID_CREDENTIALS" }, 401),
    );

    await fetchWithSessionRefresh(
      new Request("http://localhost:3000/api/auth/login", { method: "POST" }),
    );

    expect(calls).toHaveLength(1);
  });
});
