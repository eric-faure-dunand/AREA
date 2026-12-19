import createClient from "openapi-fetch";

import { RequestTimeoutError } from "./apiResult";
import type { paths } from "./schema";

// Au-delà de ce délai, l'appel échoue en « timeout ».
export const REQUEST_TIMEOUT_MS = 10_000;

export interface ApiClientOptions {
  /** Adresse du serveur choisie par l'utilisateur (M3). */
  serverUrl: string;
  /** Jeton d'accès du mobile (schéma `bearer` de l'OpenAPI), fourni par M7. */
  getAccessToken?: () => string | null;
  timeoutMs?: number;
}

/** `fetch` qui abandonne l'appel après `timeoutMs` et le signale. */
export function createTimeoutFetch(timeoutMs: number) {
  return async (request: Request): Promise<Response> => {
    // Seul ce minuteur abandonne l'appel : un abandon signale donc un délai
    // dépassé.
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    try {
      return await globalThis.fetch(request, { signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new RequestTimeoutError();
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * Client du serveur, typé par les types générés depuis l'OpenAPI : seul point
 * d'accès au réseau de l'application (ARCH-21).
 */
export function createApiClient({
  serverUrl,
  getAccessToken,
  timeoutMs = REQUEST_TIMEOUT_MS,
}: ApiClientOptions) {
  const client = createClient<paths>({
    baseUrl: serverUrl,
    fetch: createTimeoutFetch(timeoutMs),
  });
  client.use({
    onRequest({ request }) {
      const accessToken = getAccessToken?.() ?? null;
      if (accessToken !== null) {
        request.headers.set("Authorization", `Bearer ${accessToken}`);
      }
      return request;
    },
  });
  return client;
}

export type ApiClient = ReturnType<typeof createApiClient>;
