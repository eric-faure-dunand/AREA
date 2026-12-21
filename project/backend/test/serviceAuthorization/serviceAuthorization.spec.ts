import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SERVICE_AUTHORIZATIONS } from "../../src/serviceAuthorization/serviceAuthorization";

describe("service authorization metadata", () => {
  it("uses one identifier for each selected service", () => {
    assert.deepEqual(Object.keys(SERVICE_AUTHORIZATIONS).sort(), [
      "discord",
      "github",
      "google",
      "instagram",
      "nasa",
      "weather",
    ]);
  });

  it("requires a user connection for exactly the OAuth2 services", () => {
    const connectedServiceIds = Object.entries(SERVICE_AUTHORIZATIONS)
      .filter(([, service]) => service.connection === "oauth2")
      .map(([serviceId]) => serviceId)
      .sort();

    assert.deepEqual(connectedServiceIds, [
      "discord",
      "github",
      "google",
      "instagram",
    ]);
  });

  it("distinguishes the NASA server key from Open-Meteo's anonymous access", () => {
    assert.deepEqual(SERVICE_AUTHORIZATIONS.nasa, {
      authorization: "serverApiKey",
      connection: "none",
    });
    assert.deepEqual(SERVICE_AUTHORIZATIONS.weather, {
      authorization: "none",
      connection: "none",
    });
  });
});
