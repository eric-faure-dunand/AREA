// Une adresse de serveur : http ou https, un hôte, un port facultatif et un
// chemin facultatif, sans espace.
const SERVER_URL_PATTERN = /^https?:\/\/[^\s/:]+(:\d{1,5})?(\/\S*)?$/;
const TRAILING_SLASHES = /\/+$/;

/** Retire les espaces autour et les « / » de fin, pour construire les routes. */
export function normalizeServerUrl(text: string): string {
  return text.trim().replace(TRAILING_SLASHES, "");
}

/** Vérifie le format d'une adresse de serveur, avant tout appel réseau. */
export function isValidServerUrl(text: string): boolean {
  return SERVER_URL_PATTERN.test(normalizeServerUrl(text));
}
