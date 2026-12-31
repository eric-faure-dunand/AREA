/**
 * Lit une origine publique de la configuration (`WEB_ORIGIN`,
 * `SERVER_PUBLIC_URL`) : HTTPS, ou HTTP hors production, sans chemin.
 * Renvoie null si la valeur est absente ou invalide.
 */
export function parsePublicOrigin(
  configured: unknown,
  isProduction: boolean,
): string | null {
  const origin = typeof configured === "string" ? URL.parse(configured) : null;
  if (
    !origin ||
    (origin.protocol !== "https:" &&
      (isProduction || origin.protocol !== "http:")) ||
    origin.href !== `${origin.origin}/`
  ) {
    return null;
  }
  return origin.origin;
}
