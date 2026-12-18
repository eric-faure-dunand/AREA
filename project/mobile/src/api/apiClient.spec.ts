import { createApiClient } from "./apiClient";
import { requestData } from "./apiResult";
import { jsonResponse, requestOfCall } from "./testFetch";

const SERVER_URL = "http://192.168.1.10:8080";
const ACCESS_TOKEN = "access-token";

function getHealth(options: { timeoutMs?: number; token?: string } = {}) {
  const client = createApiClient({
    serverUrl: SERVER_URL,
    timeoutMs: options.timeoutMs,
    getAccessToken: () => options.token ?? null,
  });
  return requestData(client.GET("/health"));
}

function errorBody(code: string) {
  return { code, message: "debug", details: [{ field: "email" }] };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("createApiClient on success", () => {
  it("calls the configured server and returns the typed data", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "ok" }));

    await expect(getHealth()).resolves.toEqual({
      ok: true,
      data: { status: "ok" },
    });
    expect(requestOfCall(fetchSpy).url).toBe(`${SERVER_URL}/health`);
  });

  it("sends the access token as a bearer token", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "ok" }));

    await getHealth({ token: ACCESS_TOKEN });

    expect(requestOfCall(fetchSpy).headers.get("Authorization")).toBe(
      `Bearer ${ACCESS_TOKEN}`,
    );
  });

  it("sends no authorization header without a token", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "ok" }));

    await getHealth();

    expect(requestOfCall(fetchSpy).headers.has("Authorization")).toBe(false);
  });
});

describe("createApiClient on failure", () => {
  it("reports an unreachable server", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Network request failed"));

    await expect(getHealth()).resolves.toMatchObject({
      ok: false,
      kind: "unreachable",
    });
  });

  it("reports a server that does not answer in time", async () => {
    jest.spyOn(globalThis, "fetch").mockImplementation(
      (input, init) =>
        new Promise((resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new Error("aborted"));
          });
        }),
    );

    await expect(getHealth({ timeoutMs: 10 })).resolves.toMatchObject({
      ok: false,
      kind: "timeout",
    });
  });
});

describe("createApiClient on error responses", () => {
  it.each([
    [401, "unauthorized", "UNAUTHENTICATED"],
    [400, "client", "VALIDATION_ERROR"],
    [404, "client", "NOT_FOUND"],
    [500, "server", "INTERNAL_ERROR"],
  ])(
    "reports status %i as %s with the server code",
    async (status, kind, code) => {
      jest
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(jsonResponse(status, errorBody(code)));

      await expect(getHealth()).resolves.toEqual({
        ok: false,
        kind,
        code,
        details: [{ field: "email" }],
      });
    },
  );

  it("reports an error without a readable body", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("Bad Gateway", { status: 502 }));

    await expect(getHealth()).resolves.toEqual({
      ok: false,
      kind: "server",
      code: null,
      details: [],
    });
  });
});
