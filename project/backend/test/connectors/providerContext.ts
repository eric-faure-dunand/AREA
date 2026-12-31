// Contexte de connexion de test : `fetchJson` répond dans l'ordre des appels,
// sans réseau, et garde les adresses et les en-têtes demandés.
import { mock } from "node:test";
import {
  ConnectionContext,
  JsonObject,
} from "../../src/serviceOAuth/oauthProvider";

export function providerContext(
  responses: readonly JsonObject[],
  requestedScopes: readonly string[] = [],
) {
  let call = 0;
  const fetchJson = mock.fn<ConnectionContext["fetchJson"]>(() => {
    const response = responses.at(call);
    call += 1;
    return response === undefined
      ? Promise.reject(new Error("Appel inattendu"))
      : Promise.resolve(response);
  });
  const context: ConnectionContext = {
    requestedScopes,
    clientId: "client-factice",
    clientSecret: "secret-factice",
    fetchJson,
  };
  return { context, fetchJson };
}
