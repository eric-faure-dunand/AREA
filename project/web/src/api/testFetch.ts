import { vi } from "vitest";

export interface FetchCall {
  method: string;
  path: string;
  body: string;
}

type Responder = (call: FetchCall) => Response;

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

async function toFetchCall(
  input: Request | URL | string,
  init?: RequestInit,
): Promise<FetchCall> {
  const request = new Request(input, init);
  return {
    method: request.method,
    path: new URL(request.url).pathname,
    body: await request.text(),
  };
}

export function stubFetch(responder: Responder) {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(
    async (input: Request | URL | string, init?: RequestInit) => {
      const call = await toFetchCall(input, init);
      calls.push(call);
      return responder(call);
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}
