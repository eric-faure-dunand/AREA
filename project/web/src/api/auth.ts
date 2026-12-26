import { apiClient } from "./apiClient";
import { type ApiResult, requestData, requestWithoutData } from "./apiResult";
import type { components } from "./schema";

export type User = components["schemas"]["CurrentUserDto"];
export type Provider = components["schemas"]["IdentityProviderDto"];
export type RegisterRequest = components["schemas"]["RegisterDto"];

export function register(
  request: RegisterRequest,
): Promise<ApiResult<components["schemas"]["RegisteredUserDto"]>> {
  return requestData(apiClient.POST("/api/auth/register", { body: request }));
}

export function confirmAccount(token: string): Promise<ApiResult<null>> {
  return requestWithoutData(
    apiClient.POST("/api/auth/confirm", { body: { token } }),
  );
}

export function resendConfirmation(email: string): Promise<ApiResult<null>> {
  return requestWithoutData(
    apiClient.POST("/api/auth/confirm/resend", { body: { email } }),
  );
}

export async function login(
  identifier: string,
  password: string,
): Promise<ApiResult<User>> {
  const result = await requestData(
    apiClient.POST("/api/auth/login", { body: { identifier, password } }),
  );
  return result.ok ? { ok: true, data: result.data.user } : result;
}

export function logout(): Promise<ApiResult<null>> {
  return requestWithoutData(apiClient.POST("/api/auth/logout"));
}

export function fetchCurrentUser(): Promise<ApiResult<User>> {
  return requestData(apiClient.GET("/api/me"));
}

export function fetchProviders(): Promise<ApiResult<Provider[]>> {
  return requestData(apiClient.GET("/api/auth/providers"));
}

export function oidcStartUrl(providerId: string, returnTo: string): string {
  const url = new URL(
    `/api/auth/oidc/${encodeURIComponent(providerId)}/start`,
    window.location.origin,
  );
  url.searchParams.set("returnTo", returnTo);
  return url.toString();
}
