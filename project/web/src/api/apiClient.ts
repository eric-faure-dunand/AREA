import createClient from "openapi-fetch";
import type { paths } from "./schema";

const UNAUTHORIZED_STATUS = 401;
const AUTH_ROUTES_PREFIX = "/api/auth/";
const REFRESH_SESSION_PATH = "/api/auth/token";

type SessionExpiredListener = () => void;

const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

let pendingRefresh: Promise<boolean> | null = null;

async function requestSessionRefresh(): Promise<boolean> {
  const response = await globalThis.fetch(
    new URL(REFRESH_SESSION_PATH, window.location.origin),
    { method: "POST", credentials: "same-origin" },
  );
  return response.ok;
}

function refreshSession(): Promise<boolean> {
  pendingRefresh ??= requestSessionRefresh().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

export async function fetchWithSessionRefresh(
  request: Request,
): Promise<Response> {
  const retryRequest = request.clone();
  const response = await globalThis.fetch(request);
  const isAuthRoute = new URL(request.url).pathname.startsWith(
    AUTH_ROUTES_PREFIX,
  );
  if (response.status !== UNAUTHORIZED_STATUS || isAuthRoute) {
    return response;
  }
  if (await refreshSession()) {
    return globalThis.fetch(retryRequest);
  }
  sessionExpiredListeners.forEach((listener) => {
    listener();
  });
  return response;
}

export const apiClient = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: "same-origin",
  fetch: fetchWithSessionRefresh,
});
