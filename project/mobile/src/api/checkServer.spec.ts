import { checkServer } from "./checkServer";
import { jsonResponse, requestOfCall } from "./testFetch";

const SERVER_URL = "http://192.168.1.10:8080";

describe("checkServer", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns true when the health route answers OK", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "ok" }));

    await expect(checkServer(SERVER_URL)).resolves.toBe(true);
    expect(requestOfCall(fetchSpy).url).toBe(`${SERVER_URL}/health`);
  });

  it("returns false when the server answers with an error", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        jsonResponse(500, { code: "INTERNAL_ERROR", message: "debug" }),
      );

    await expect(checkServer(SERVER_URL)).resolves.toBe(false);
  });

  it("returns false when the server cannot be reached", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Network request failed"));

    await expect(checkServer(SERVER_URL)).resolves.toBe(false);
  });
});
