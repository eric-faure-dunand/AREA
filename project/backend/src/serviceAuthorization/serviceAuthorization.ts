type ServiceAuthorization =
  | { authorization: "oauth2"; connection: "oauth2" }
  | { authorization: "serverApiKey" | "none"; connection: "none" };

// Le champ connection indique uniquement si l'utilisateur doit connecter son compte.
export const SERVICE_AUTHORIZATIONS = {
  github: { authorization: "oauth2", connection: "oauth2" },
  discord: { authorization: "oauth2", connection: "oauth2" },
  google: { authorization: "oauth2", connection: "oauth2" },
  instagram: { authorization: "oauth2", connection: "oauth2" },
  weather: { authorization: "none", connection: "none" },
  nasa: { authorization: "serverApiKey", connection: "none" },
} as const satisfies Readonly<Record<string, ServiceAuthorization>>;

export type ServiceId = keyof typeof SERVICE_AUTHORIZATIONS;
