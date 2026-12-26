import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SessionAccessTokenService } from "../../../src/auth/session/sessionAccessToken.service";
import { SessionAuthenticationService } from "../../../src/auth/session/sessionAuthentication.service";
import { getAccessToken } from "../../../src/auth/session/sessionHttp";
import { DatabaseService } from "../../../src/database/database.service";

const IDENTITY = {
  userId: "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce",
  sessionId: "68a6e931-f0e5-4e31-b165-d03b1f332ffa",
};
const UNAUTHENTICATED = { code: "UNAUTHENTICATED", message: "Unauthenticated" };
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

function expectError(
  operation: Promise<unknown>,
  status: number,
  body: object,
) {
  return assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof HttpException);
    assert.equal(error.getStatus(), status);
    assert.deepEqual(error.getResponse(), body);
    assert.equal(error.cause, undefined);
    return true;
  });
}

describe("SessionAuthenticationService", () => {
  const config = new ConfigService();
  config.get = () => undefined;
  const database = new DatabaseService(config);
  const signing = new ConfigService();
  signing.get = () => Buffer.alloc(32, 0x11).toString("base64url");
  const accessTokens = new SessionAccessTokenService(signing);
  const service = new SessionAuthenticationService(database, accessTokens);

  it("lit le cookie d'accès ou le Bearer sans exiger d'origine ni de mode mobile", () => {
    assert.equal(
      getAccessToken({
        cookie: "autre=1; area_session=acces; area_refresh=refresh",
      }),
      "acces",
    );
    assert.equal(getAccessToken({ authorization: "Bearer acces" }), "acces");
    assert.equal(
      getAccessToken({
        authorization: "bearer acces",
        "x-area-client": "mobile",
      }),
      "acces",
    );
  });

  it("refuse les preuves manquantes ou invalides avant toute lecture en base", async (context) => {
    const db = context.mock.getter(database, "db");
    for (const headers of [
      {},
      { cookie: "area_refresh=refresh-factice" },
      { cookie: "area_session=" },
      { authorization: "Basic factice" },
      { authorization: "Bearer" },
      { authorization: "Bearer jeton-invalide" },
      { cookie: "area_session=jeton-invalide" },
    ]) {
      await expectError(service.authenticate(headers), 401, UNAUTHENTICATED);
    }
    assert.equal(db.mock.callCount(), 0);
  });

  it("refuse les transports mixtes et les cookies d'accès ambigus", async () => {
    for (const headers of [
      { authorization: "Bearer acces", cookie: "area_session=acces" },
      { authorization: "Bearer acces", cookie: "area_refresh=refresh" },
      { "x-area-client": "mobile", cookie: "area_session=acces" },
      { "x-area-client": "inconnu", authorization: "Bearer acces" },
      { cookie: "area_session=acces; area_session=autre" },
    ]) {
      await expectError(service.authenticate(headers), 400, {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
      });
    }
  });

  it("masque les erreurs de configuration et de lecture de la session", async (context) => {
    const { accessToken } = await accessTokens.sign(
      IDENTITY,
      new Date(Date.now() + 60_000),
    );
    const headers = { authorization: `Bearer ${accessToken}` };
    const invalidKey = new SessionAuthenticationService(
      database,
      new SessionAccessTokenService(config),
    );
    await expectError(invalidKey.authenticate(headers), 500, INTERNAL_ERROR);
    context.mock.getter(database, "db", () => {
      throw new Error("détail sensible factice");
    });
    await expectError(service.authenticate(headers), 500, INTERNAL_ERROR);
  });
});
