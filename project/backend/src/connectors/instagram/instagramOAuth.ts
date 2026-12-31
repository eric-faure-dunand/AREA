import {
  JsonObject,
  OAuthProvider,
  standardConnection,
  TokenResponseError,
} from "../../serviceOAuth/oauthProvider";

const GRAPH_API = "https://graph.instagram.com";

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Instagram enveloppe certaines réponses dans `data[0]`. */
function firstEntry(response: JsonObject): JsonObject {
  const data: unknown = response.data;
  const entry: unknown = Array.isArray(data) ? data.at(0) : response;
  if (!isObject(entry)) {
    throw new TokenResponseError();
  }
  return entry;
}

/**
 * Instagram Login (API Instagram avec connexion Instagram). Le code donne un
 * jeton d'une heure, échangé aussitôt contre un jeton de 60 jours. PKCE n'est
 * pas documenté ; les portées sont séparées par des virgules.
 */
export const INSTAGRAM_OAUTH: OAuthProvider = {
  serviceId: "instagram",
  authorizationUrl: "https://www.instagram.com/oauth/authorize",
  tokenUrl: "https://api.instagram.com/oauth/access_token",
  usesPkce: false,
  scopeSeparator: ",",
  toConnection: async (response, context) => {
    const shortLived = firstEntry(response);
    const { access_token: shortToken, permissions } = shortLived;
    if (typeof shortToken !== "string" || shortToken === "") {
      throw new TokenResponseError();
    }
    const exchange = new URLSearchParams({
      grant_type: "ig_exchange_token",
      client_secret: context.clientSecret,
      access_token: shortToken,
    });
    const connection = standardConnection(
      await context.fetchJson(`${GRAPH_API}/access_token?${exchange}`),
      context.requestedScopes,
    );
    const profileQuery = new URLSearchParams({
      fields: "user_id,username",
      access_token: connection.credentials.accessToken ?? "",
    });
    const profile = firstEntry(
      await context.fetchJson(`${GRAPH_API}/me?${profileQuery}`),
    );
    return {
      ...connection,
      scopes:
        typeof permissions === "string"
          ? permissions.split(",").filter((scope) => scope !== "")
          : connection.scopes,
      account: typeof profile.username === "string" ? profile.username : null,
    };
  },
};
