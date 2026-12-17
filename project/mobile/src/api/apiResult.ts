import type { components } from "./schema";

const UNAUTHORIZED_STATUS = 401;
const FIRST_SERVER_ERROR_STATUS = 500;

export type ErrorDetail = components["schemas"]["ErrorDetailDto"];

/**
 * Catégories d'échec communes à tous les appels au serveur (M4) : chaque écran
 * choisit son message selon la catégorie, sans relire le code HTTP.
 */
export type ApiErrorKind =
  "unreachable" | "timeout" | "unauthorized" | "client" | "server";

export interface ApiFailure {
  ok: false;
  kind: ApiErrorKind;
  /** Code stable renvoyé par le serveur (ex. `VALIDATION_ERROR`), s'il existe. */
  code: string | null;
  details: ErrorDetail[];
}

export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

/** Réponse d'un appel du client généré (openapi-fetch). */
interface ApiCallResponse<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Levée quand le serveur ne répond pas dans le délai imparti. */
export class RequestTimeoutError extends Error {
  constructor() {
    super("The server did not answer in time");
    this.name = "RequestTimeoutError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === UNAUTHORIZED_STATUS) {
    return "unauthorized";
  }
  return status >= FIRST_SERVER_ERROR_STATUS ? "server" : "client";
}

function failure(kind: ApiErrorKind, body: unknown = null): ApiFailure {
  if (!isRecord(body) || typeof body.code !== "string") {
    return { ok: false, kind, code: null, details: [] };
  }
  const details = Array.isArray(body.details)
    ? body.details.filter(isRecord)
    : [];
  return { ok: false, kind, code: body.code, details };
}

/**
 * Transforme un appel du client généré en résultat typé, sans exception :
 * réseau coupé, délai dépassé et réponses d'erreur deviennent des échecs.
 */
export async function requestData<T>(
  call: Promise<ApiCallResponse<T>>,
): Promise<ApiResult<T>> {
  let result: ApiCallResponse<T>;
  try {
    result = await call;
  } catch (error) {
    // Aucune réponse du serveur : l'erreur est traduite en catégorie,
    // affichée par l'écran (CC-9).
    return failure(
      error instanceof RequestTimeoutError ? "timeout" : "unreachable",
    );
  }
  if (!result.response.ok) {
    return failure(kindForStatus(result.response.status), result.error);
  }
  if (result.data === undefined) {
    return failure("server");
  }
  return { ok: true, data: result.data };
}
