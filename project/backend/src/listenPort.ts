/** Port d'écoute utilisé quand la variable d'environnement PORT est absente. */
export const DEFAULT_PORT = 3000;

const MIN_PORT = 1;
const MAX_PORT = 65535;

export function resolveListenPort(rawPort: string | undefined): number {
  if (rawPort === undefined) {
    return DEFAULT_PORT;
  }
  const port = Number(rawPort);
  const isValidPort =
    /^\d+$/.test(rawPort) && port >= MIN_PORT && port <= MAX_PORT;
  if (!isValidPort) {
    throw new Error(
      `Invalid PORT "${rawPort}": expected an integer between ${String(MIN_PORT)} and ${String(MAX_PORT)}`,
    );
  }
  return port;
}
