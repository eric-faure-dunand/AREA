// Au-delà de ce délai, le serveur est considéré comme injoignable.
const CHECK_TIMEOUT_MS = 5000;
const HEALTH_ROUTE = "/health";

/**
 * Teste la connexion au serveur sur sa route de santé.
 * Appel direct en attendant le client généré depuis l'OpenAPI (M4, ARCH-21).
 */
export async function checkServer(serverUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, CHECK_TIMEOUT_MS);

  try {
    const response = await fetch(`${serverUrl}${HEALTH_ROUTE}`, {
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    // Réseau coupé, hôte inconnu ou délai dépassé : pour l'utilisateur, le
    // serveur est injoignable, et l'écran l'affiche.
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
