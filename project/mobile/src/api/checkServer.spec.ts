import { checkServer } from "./checkServer";

const SERVER_URL = "http://192.168.1.10:8080";

describe("checkServer", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns true when the health route answers OK", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));

    await expect(checkServer(SERVER_URL)).resolves.toBe(true);
    const [calledUrl, init] = fetchSpy.mock.calls[0] ?? [];
    expect(calledUrl).toBe(`${SERVER_URL}/health`);
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("returns false when the server answers with an error", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 500 }));

    await expect(checkServer(SERVER_URL)).resolves.toBe(false);
  });

  it("returns false when the server cannot be reached", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Network request failed"));

    await expect(checkServer(SERVER_URL)).resolves.toBe(false);
  });
});
