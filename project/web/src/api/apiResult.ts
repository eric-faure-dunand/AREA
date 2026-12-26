import type { components } from "./schema";

export const NETWORK_ERROR = "NETWORK";
export const UNKNOWN_ERROR = "UNKNOWN";

export type ErrorDetail = components["schemas"]["ErrorDetailDto"];

export interface ApiFailure {
  ok: false;
  code: string;
  details: ErrorDetail[];
}

export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

interface ApiCallResponse<T> {
  data?: T;
  error?: unknown;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isErrorDetail(value: unknown): value is ErrorDetail {
  return isRecord(value);
}

export function toFailure(error: unknown): ApiFailure {
  if (!isRecord(error) || typeof error.code !== "string") {
    return { ok: false, code: UNKNOWN_ERROR, details: [] };
  }
  const details = Array.isArray(error.details)
    ? error.details.filter(isErrorDetail)
    : [];
  return { ok: false, code: error.code, details };
}

function networkFailure(): ApiFailure {
  return { ok: false, code: NETWORK_ERROR, details: [] };
}

async function settle<T>(
  call: Promise<ApiCallResponse<T>>,
): Promise<ApiCallResponse<T> | null> {
  try {
    return await call;
  } catch {
    return null;
  }
}

export async function requestData<T>(
  call: Promise<ApiCallResponse<T>>,
): Promise<ApiResult<T>> {
  const response = await settle(call);
  if (response === null) {
    return networkFailure();
  }
  if (response.error !== undefined) {
    return toFailure(response.error);
  }
  if (response.data === undefined) {
    return toFailure(null);
  }
  return { ok: true, data: response.data };
}

export async function requestWithoutData(
  call: Promise<ApiCallResponse<unknown>>,
): Promise<ApiResult<null>> {
  const response = await settle(call);
  if (response === null) {
    return networkFailure();
  }
  if (response.error !== undefined) {
    return toFailure(response.error);
  }
  return { ok: true, data: null };
}
