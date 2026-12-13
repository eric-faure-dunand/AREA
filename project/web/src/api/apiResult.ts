export const NETWORK_ERROR = "NETWORK";
export const UNKNOWN_ERROR = "UNKNOWN";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; code: string };

interface ApiCallResponse<T> {
  data?: T;
  error?: unknown;
}

export function readErrorCode(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return UNKNOWN_ERROR;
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
    return { ok: false, code: NETWORK_ERROR };
  }
  if (response.error !== undefined) {
    return { ok: false, code: readErrorCode(response.error) };
  }
  if (response.data === undefined) {
    return { ok: false, code: UNKNOWN_ERROR };
  }
  return { ok: true, data: response.data };
}

export async function requestWithoutData(
  call: Promise<ApiCallResponse<unknown>>,
): Promise<ApiResult<null>> {
  const response = await settle(call);
  if (response === null) {
    return { ok: false, code: NETWORK_ERROR };
  }
  if (response.error !== undefined) {
    return { ok: false, code: readErrorCode(response.error) };
  }
  return { ok: true, data: null };
}
