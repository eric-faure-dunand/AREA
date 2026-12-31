import {
  OAuthProvider,
  standardConnection,
} from "../../serviceOAuth/oauthProvider";

const GITHUB_API = "https://api.github.com";

/**
 * Autorisation de l'utilisateur d'une GitHub App. Les permissions viennent de
 * l'application et de son installation (C3), pas de `scope` : la réponse
 * porte une liste de portées vide.
 */
export const GITHUB_OAUTH: OAuthProvider = {
  serviceId: "github",
  authorizationUrl: "https://github.com/login/oauth/authorize",
  tokenUrl: "https://github.com/login/oauth/access_token",
  usesPkce: true,
  toConnection: async (response, context) => {
    const connection = standardConnection(response, context.requestedScopes);
    const user = await context.fetchJson(`${GITHUB_API}/user`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${connection.credentials.accessToken ?? ""}`,
        // L'API de GitHub refuse une requête sans User-Agent.
        "User-Agent": "AREA",
      },
    });
    return {
      ...connection,
      account: typeof user.login === "string" ? user.login : null,
    };
  },
};
