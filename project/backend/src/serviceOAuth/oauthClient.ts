import { createHash } from "node:crypto";
import {
  ConnectionContext,
  JsonObject,
  JsonRequest,
  ObtainedConnection,
  OAuthProvider,
  standardConnection,
  TokenResponseError,
} from "./oauthProvider";

const REQUEST_TIMEOUT_MS = 10_000;

/** Réglages du client, lus de la configuration du serveur. */
export interface OAuthClientSettings {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** Portées demandées, dans l'ordre de C2. */
  scopes: readonly string[];
}

function isRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Requête JSON vers un fournisseur : délai maximal, aucune redirection suivie. */
export async function fetchJson(
  url: string,
  request: JsonRequest = {},
): Promise<JsonObject> {
  const response = await fetch(url, {
    method: request.method ?? "GET",
    headers: { Accept: "application/json", ...request.headers },
    body: request.body,
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new TokenResponseError();
  }
  const payload: unknown = await response.json();
  if (!isRecord(payload)) {
    throw new TokenResponseError();
  }
  return payload;
}

function readStandard(
  response: JsonObject,
  context: ConnectionContext,
): Promise<ObtainedConnection> {
  return Promise.resolve(standardConnection(response, context.requestedScopes));
}

/** Client OAuth2 d'un service : adresse d'autorisation et échange du code. */
export class OAuthClient {
  constructor(
    private readonly provider: OAuthProvider,
    private readonly settings: OAuthClientSettings,
  ) {}

  get usesPkce(): boolean {
    return this.provider.usesPkce;
  }

  /** Adresse du fournisseur ; un `verifier` ajoute le défi PKCE S256. */
  authorizationUrl(state: string, verifier: string | null): string {
    const url = new URL(this.provider.authorizationUrl);
    const params = url.searchParams;
    for (const [name, value] of Object.entries(
      this.provider.authorizationParams ?? {},
    )) {
      params.set(name, value);
    }
    params.set("response_type", "code");
    params.set("client_id", this.settings.clientId);
    params.set("redirect_uri", this.settings.redirectUri);
    params.set("state", state);
    if (this.settings.scopes.length > 0) {
      const separator = this.provider.scopeSeparator ?? " ";
      params.set("scope", this.settings.scopes.join(separator));
    }
    if (verifier !== null) {
      const challenge = createHash("sha256").update(verifier).digest();
      params.set("code_challenge", challenge.toString("base64url"));
      params.set("code_challenge_method", "S256");
    }
    return url.href;
  }

  /** Échange le code contre les credentials que la connexion conserve. */
  async obtainConnection(
    code: string,
    verifier: string | null,
  ): Promise<ObtainedConnection> {
    const { clientId, clientSecret, redirectUri, scopes } = this.settings;
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    });
    if (verifier !== null) {
      body.set("code_verifier", verifier);
    }
    const response = await fetchJson(this.provider.tokenUrl, {
      method: "POST",
      body,
    });
    const toConnection = this.provider.toConnection ?? readStandard;
    return toConnection(response, {
      requestedScopes: scopes,
      clientId,
      clientSecret,
      fetchJson,
    });
  }
}
