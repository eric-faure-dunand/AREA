import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { isUUID } from "class-validator";
import { jwtVerify, SignJWT } from "jose";

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const MILLISECONDS_PER_SECOND = 1_000;
const SIGNING_ALGORITHM = "HS256";
const TOKEN_TYPE = "area-access+jwt";
const TOKEN_ISSUER = "area";
const TOKEN_AUDIENCE = "area-api";
const SIGNING_KEY_BYTES = 32;
const SIGNING_KEY_BASE64URL_LENGTH = 43;
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

interface SessionIdentity {
  userId: string;
  sessionId: string;
}

function hasValidLifetime(issuedAt: unknown, expiresAt: unknown): boolean {
  return (
    typeof issuedAt === "number" &&
    typeof expiresAt === "number" &&
    Number.isSafeInteger(issuedAt) &&
    Number.isSafeInteger(expiresAt) &&
    expiresAt > issuedAt &&
    expiresAt - issuedAt <= ACCESS_TOKEN_TTL_SECONDS
  );
}

@Injectable()
export class SessionAccessTokenService {
  constructor(private readonly config: ConfigService) {}

  /** Émet un jeton d'accès borné par l'expiration absolue de la session. */
  async sign(
    identity: SessionIdentity,
    sessionExpiresAt: Date,
  ): Promise<{ accessToken: string; expiresIn: number }> {
    const issuedAt = Math.floor(Date.now() / MILLISECONDS_PER_SECOND);
    const expiresAt = Math.min(
      issuedAt + ACCESS_TOKEN_TTL_SECONDS,
      Math.floor(sessionExpiresAt.getTime() / MILLISECONDS_PER_SECOND),
    );
    try {
      if (!Number.isSafeInteger(expiresAt) || expiresAt <= issuedAt) {
        throw new Error(
          "Session expiration does not allow access token issuance",
        );
      }
      const accessToken = await new SignJWT({ sid: identity.sessionId })
        .setProtectedHeader({ alg: SIGNING_ALGORITHM, typ: TOKEN_TYPE })
        .setIssuer(TOKEN_ISSUER)
        .setAudience(TOKEN_AUDIENCE)
        .setSubject(identity.userId)
        .setIssuedAt(issuedAt)
        .setExpirationTime(expiresAt)
        .sign(this.getKey());
      return { accessToken, expiresIn: expiresAt - issuedAt };
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
  }

  /** Vérifie le JWT AREA. U8 devra aussi contrôler l'état de la session en base. */
  async verify(accessToken: string): Promise<SessionIdentity | null> {
    const key = this.getKey();
    try {
      const { payload } = await jwtVerify(accessToken, key, {
        algorithms: [SIGNING_ALGORITHM],
        typ: TOKEN_TYPE,
        issuer: TOKEN_ISSUER,
        audience: TOKEN_AUDIENCE,
        maxTokenAge: ACCESS_TOKEN_TTL_SECONDS,
        requiredClaims: ["sub", "sid", "iat", "exp"],
      });
      const { sub, sid, iat, exp } = payload;
      if (
        typeof sub !== "string" ||
        !isUUID(sub) ||
        typeof sid !== "string" ||
        !isUUID(sid) ||
        !hasValidLifetime(iat, exp)
      ) {
        return null;
      }
      return { userId: sub, sessionId: sid };
    } catch {
      return null;
    }
  }

  private getKey(): Buffer {
    const configuredKey = this.config.get<unknown>("SESSION_SIGNING_KEY");
    if (
      typeof configuredKey === "string" &&
      configuredKey.length === SIGNING_KEY_BASE64URL_LENGTH
    ) {
      const key = Buffer.from(configuredKey, "base64url");
      if (
        key.length === SIGNING_KEY_BYTES &&
        key.toString("base64url") === configuredKey
      ) {
        return key;
      }
    }
    throw new InternalServerErrorException(INTERNAL_ERROR);
  }
}
