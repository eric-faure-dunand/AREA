import {
  SERVICE_AUTHORIZATIONS,
  ServiceId,
} from "../serviceAuthorization/serviceAuthorization";
import type { ServiceCredentials } from "../serviceConnections/serviceConnections.service";

type Authorizations = typeof SERVICE_AUTHORIZATIONS;

/** Services dont l'utilisateur connecte son compte par OAuth2 (C2). */
export type OAuthServiceId = {
  [Id in ServiceId]: Authorizations[Id] extends { connection: "oauth2" }
    ? Id
    : never;
}[ServiceId];

export function isServiceId(value: string): value is ServiceId {
  return Object.hasOwn(SERVICE_AUTHORIZATIONS, value);
}

export function isOAuthService(
  serviceId: ServiceId,
): serviceId is OAuthServiceId {
  return SERVICE_AUTHORIZATIONS[serviceId].connection === "oauth2";
}

/** Objet JSON reçu d'un fournisseur (point de jeton ou API). */
export type JsonObject = Readonly<Record<string, unknown>>;

/** Ce que la connexion conserve après l'échange du code. */
export interface ObtainedConnection {
  credentials: Partial<ServiceCredentials>;
  scopes: string[];
  expiresAt: Date | null;
  account: string | null;
}

/** Options d'une requête JSON vers un fournisseur. */
export interface JsonRequest {
  method?: "GET" | "POST";
  headers?: Readonly<Record<string, string>>;
  body?: URLSearchParams;
}

/** Ce que le flux remet au fournisseur pour finir la connexion. */
export interface ConnectionContext {
  /** Portées demandées, dans l'ordre de C2. */
  requestedScopes: readonly string[];
  clientId: string;
  clientSecret: string;
  /**
   * Requête JSON avec délai maximal et sans redirection ; une réponse en
   * erreur ou qui n'est pas un objet est refusée.
   */
  fetchJson: (url: string, request?: JsonRequest) => Promise<JsonObject>;
}

/**
 * Configuration OAuth2 d'un service. Les identifiants du client viennent de
 * l'environnement : `<SERVICE>_OAUTH_CLIENT_ID` et `<SERVICE>_OAUTH_CLIENT_SECRET`.
 */
export interface OAuthProvider {
  serviceId: OAuthServiceId;
  authorizationUrl: string;
  tokenUrl: string;
  /** Vrai si le fournisseur accepte PKCE avec la méthode S256. */
  usesPkce: boolean;
  /** Paramètres propres au fournisseur, ajoutés à l'adresse d'autorisation. */
  authorizationParams?: Readonly<Record<string, string>>;
  /** Séparateur des portées dans `scope` ; une espace par défaut (RFC 6749). */
  scopeSeparator?: string;
  /**
   * Lit la réponse du point de jeton et fait les appels qui suivent (compte
   * affiché, jeton longue durée) ; `standardConnection` par défaut.
   */
  toConnection?: (
    response: JsonObject,
    context: ConnectionContext,
  ) => Promise<ObtainedConnection>;
}

/** Jeton d'injection de la liste des fournisseurs configurés. */
export const OAUTH_PROVIDERS = Symbol("OAUTH_PROVIDERS");

export class TokenResponseError extends Error {
  constructor() {
    super("Token response cannot be used");
    this.name = "TokenResponseError";
  }
}

/**
 * Lecture de la réponse standard (RFC 6749, section 5.1) : le jeton d'accès
 * est obligatoire, le reste est facultatif.
 */
export function standardConnection(
  response: JsonObject,
  requestedScopes: readonly string[],
): ObtainedConnection {
  const accessToken = response.access_token;
  const refreshToken = response.refresh_token;
  const expiresIn = response.expires_in;
  const granted = response.scope;
  if (typeof accessToken !== "string" || accessToken === "") {
    throw new TokenResponseError();
  }
  return {
    credentials: {
      accessToken,
      refreshToken: typeof refreshToken === "string" ? refreshToken : null,
    },
    // Le fournisseur peut omettre `scope` s'il accorde les portées demandées.
    scopes:
      typeof granted === "string"
        ? granted.split(" ").filter((scope) => scope !== "")
        : [...requestedScopes],
    expiresAt:
      typeof expiresIn === "number" && expiresIn > 0
        ? new Date(Date.now() + expiresIn * 1_000)
        : null,
    account: null,
  };
}
