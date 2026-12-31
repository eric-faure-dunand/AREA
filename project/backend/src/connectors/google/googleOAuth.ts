import { SERVICE_AUTHORIZATIONS } from "../../serviceAuthorization/serviceAuthorization";
import {
  OAuthProvider,
  standardConnection,
} from "../../serviceOAuth/oauthProvider";

const [GMAIL_READONLY] =
  SERVICE_AUTHORIZATIONS.google.components.google_gmail_message_received.scopes;

/**
 * Google : `access_type=offline` donne un jeton de rafraîchissement et
 * `prompt=consent` le redemande à chaque connexion. Le compte affiché est
 * l'adresse Gmail, lue seulement si la lecture des mails a été accordée.
 */
export const GOOGLE_OAUTH: OAuthProvider = {
  serviceId: "google",
  authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: "https://oauth2.googleapis.com/token",
  usesPkce: true,
  authorizationParams: { access_type: "offline", prompt: "consent" },
  toConnection: async (response, context) => {
    const connection = standardConnection(response, context.requestedScopes);
    // L'utilisateur peut décocher une portée sur l'écran de consentement.
    if (!connection.scopes.includes(GMAIL_READONLY)) {
      return connection;
    }
    const profile = await context.fetchJson(
      "https://gmail.googleapis.com/gmail/v1/users/me/profile",
      {
        headers: {
          Authorization: `Bearer ${connection.credentials.accessToken ?? ""}`,
        },
      },
    );
    return {
      ...connection,
      account:
        typeof profile.emailAddress === "string" ? profile.emailAddress : null,
    };
  },
};
