import { createApiClient } from "./apiClient";
import { requestData } from "./apiResult";

// Plus court que le délai des autres appels : l'utilisateur attend la réponse
// devant l'écran de configuration.
const CHECK_TIMEOUT_MS = 5000;

/** Teste la connexion au serveur sur sa route de santé. */
export async function checkServer(serverUrl: string): Promise<boolean> {
  const client = createApiClient({ serverUrl, timeoutMs: CHECK_TIMEOUT_MS });
  const result = await requestData(client.GET("/health"));
  return result.ok;
}
