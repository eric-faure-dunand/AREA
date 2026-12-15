import createClient from "openapi-fetch";
import type { components, paths } from "../../../shared/api/schema";

export type Catalogue = components["schemas"]["Catalogue"];
export type RegisterError = components["schemas"]["Error"]["code"] | "NETWORK";

/**
 * Client typé, généré depuis shared/openapi.yaml (W3).
 * fetch est relu à chaque appel pour pouvoir être remplacé dans les tests.
 */
const api = createClient<paths>({
  baseUrl: window.location.origin,
  fetch: (request) => globalThis.fetch(request),
});

/** Charge le catalogue servi par le serveur (W4) : rien n'est codé en dur. */
export async function loadCatalogue(): Promise<Catalogue> {
  const { data, error } = await api.GET("/about.json");
  if (error || !data) throw new Error("catalogue indisponible");
  return data;
}

/** Renvoie null si le compte est créé, sinon le code d'erreur déclaré dans le contrat. */
export async function register(email: string, password: string): Promise<RegisterError | null> {
  try {
    const { error } = await api.POST("/api/auth/register", { body: { email, password } });
    return error ? error.code : null;
  } catch {
    return "NETWORK";
  }
}
