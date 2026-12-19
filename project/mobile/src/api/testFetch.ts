// Outils des tests : réponses factices du serveur, sans réseau.

/** Réponse JSON factice avec le statut donné. */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Requête reçue par le `fetch` remplacé lors d'un appel donné. */
export function requestOfCall(
  fetchSpy: jest.SpiedFunction<typeof fetch>,
  callIndex = 0,
): Request {
  const input = fetchSpy.mock.calls[callIndex]?.[0];
  if (!(input instanceof Request)) {
    throw new Error("fetch was not called with a Request");
  }
  return input;
}
