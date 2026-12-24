import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { jwtVerify, SignJWT } from "jose";
import { SessionAccessTokenService } from "../../../src/auth/session/sessionAccessToken.service";

const KEY = Buffer.alloc(32, 0x11);
const IDENTITY = {
  userId: "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce",
  sessionId: "68a6e931-f0e5-4e31-b165-d03b1f332ffa",
};
const EXPIRES_AT = new Date(Date.now() + 60 * 60 * 1_000);

function tokenService(configuredKey: unknown): SessionAccessTokenService {
  const config = new ConfigService();
  config.get = () => configuredKey;
  return new SessionAccessTokenService(config);
}

describe("SessionAccessTokenService", () => {
  const service = tokenService(KEY.toString("base64url"));

  it("signe les seuls claims de session attendus pour 15 minutes au maximum", async () => {
    const { accessToken, expiresIn } = await service.sign(IDENTITY, EXPIRES_AT);
    assert.equal(expiresIn, 900);
    const { protectedHeader, payload } = await jwtVerify(accessToken, KEY);
    assert.deepEqual(protectedHeader, { alg: "HS256", typ: "area-access+jwt" });
    assert.ok(typeof payload.iat === "number");
    assert.deepEqual(payload, {
      iss: "area",
      aud: "area-api",
      sub: IDENTITY.userId,
      sid: IDENTITY.sessionId,
      iat: payload.iat,
      exp: payload.iat + 900,
    });
    assert.deepEqual(await service.verify(accessToken), IDENTITY);
  });

  it("borne le JWT par l'échéance absolue et refuse d'émettre pour une session expirée", async () => {
    const sessionExpiry = new Date(Date.now() + 60_000);
    const { accessToken, expiresIn } = await service.sign(
      IDENTITY,
      sessionExpiry,
    );
    const { payload } = await jwtVerify(accessToken, KEY);
    assert.ok(expiresIn > 0 && expiresIn <= 60);
    assert.equal(payload.exp, Math.floor(sessionExpiry.getTime() / 1_000));
    await assert.rejects(service.sign(IDENTITY, new Date(0)), HttpException);
  });

  it("refuse les JWT dont la signature, l'algorithme, le type ou les claims sont invalides", async () => {
    const now = Math.floor(Date.now() / 1_000);
    const claims = {
      iss: "area",
      aud: "area-api",
      sub: IDENTITY.userId,
      sid: IDENTITY.sessionId,
      iat: now,
      exp: now + 900,
    };
    for (const [payload, alg, typ, key] of [
      [claims, "HS256", "area-access+jwt", Buffer.alloc(32, 0x22)],
      [claims, "HS384", "area-access+jwt", Buffer.alloc(48, 0x11)],
      [claims, "HS256", "JWT", KEY],
      [{ ...claims, iss: "external-idp" }, "HS256", "area-access+jwt", KEY],
      [{ ...claims, aud: "another-api" }, "HS256", "area-access+jwt", KEY],
      [{ ...claims, sub: "invalid" }, "HS256", "area-access+jwt", KEY],
      [{ ...claims, sid: undefined }, "HS256", "area-access+jwt", KEY],
      [{ ...claims, exp: undefined }, "HS256", "area-access+jwt", KEY],
      [{ ...claims, exp: now - 1 }, "HS256", "area-access+jwt", KEY],
      [{ ...claims, exp: now + 901 }, "HS256", "area-access+jwt", KEY],
      [{ ...claims, iat: now + 60 }, "HS256", "area-access+jwt", KEY],
    ] as const) {
      const token = await new SignJWT(payload)
        .setProtectedHeader({ alg, typ })
        .sign(key);
      assert.equal(await service.verify(token), null);
    }
  });

  it("identifie un JWT expiré uniquement pour vérifier la cohérence des preuves", async () => {
    const now = Math.floor(Date.now() / 1_000);
    const claims = {
      iss: "area",
      aud: "area-api",
      sub: IDENTITY.userId,
      sid: IDENTITY.sessionId,
      iat: now - 900,
      exp: now - 1,
    };
    const header = { alg: "HS256", typ: "area-access+jwt" };
    const expired = await new SignJWT(claims)
      .setProtectedHeader(header)
      .sign(KEY);
    assert.equal(await service.verify(expired), null);
    assert.deepEqual(await service.verifyForRevocation(expired), {
      identity: IDENTITY,
      expiresAt: new Date(claims.exp * 1_000),
    });

    for (const invalid of [
      await new SignJWT(claims)
        .setProtectedHeader(header)
        .sign(Buffer.alloc(32, 0x22)),
      await new SignJWT({ ...claims, aud: "another-api" })
        .setProtectedHeader(header)
        .sign(KEY),
      await new SignJWT({ ...claims, sid: "invalid" })
        .setProtectedHeader(header)
        .sign(KEY),
      await new SignJWT({ ...claims, iat: now - 1000 })
        .setProtectedHeader(header)
        .sign(KEY),
    ]) {
      assert.equal(await service.verifyForRevocation(invalid), null);
    }
  });

  it("rejette la configuration absente, mal formée ou trop courte sans exposer la valeur", async () => {
    for (const invalidKey of [
      undefined,
      "",
      123,
      "secret-factice-trop-court",
      "a".repeat(43),
      KEY.toString("base64"),
    ]) {
      await assert.rejects(
        tokenService(invalidKey).sign(IDENTITY, EXPIRES_AT),
        (error: unknown) => {
          assert.ok(error instanceof HttpException);
          assert.equal(error.getStatus(), 500);
          assert.deepEqual(error.getResponse(), {
            code: "INTERNAL_ERROR",
            message: "Internal error",
          });
          assert.equal(error.cause, undefined);
          return true;
        },
      );
    }
  });

  it("renvoie 500 si la clé de vérification est absente ou invalide, sans exposer de détail", async () => {
    const { accessToken } = await service.sign(IDENTITY, EXPIRES_AT);
    for (const invalidKey of [undefined, "clé-factice-invalide"]) {
      await assert.rejects(
        tokenService(invalidKey).verify(accessToken),
        (error: unknown) => {
          assert.ok(error instanceof HttpException);
          assert.equal(error.getStatus(), 500);
          assert.deepEqual(error.getResponse(), {
            code: "INTERNAL_ERROR",
            message: "Internal error",
          });
          assert.equal(error.cause, undefined);
          return true;
        },
      );
    }
  });
});
