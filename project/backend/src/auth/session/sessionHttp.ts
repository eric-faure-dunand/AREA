import type { IncomingHttpHeaders } from "node:http";
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { INVALID_REQUEST } from "../../common/validation/apiValidation.pipe";
import { RefreshSessionDto } from "../dto/refreshSession.dto";
import {
  CurrentUserDto,
  SessionDto,
  SessionTokensDto,
} from "../dto/session.dto";
import { SessionProofs } from "./session.service";
import { SessionExpiredException } from "./sessionExpired.exception";

export const ACCESS_COOKIE = "area_session";
export const REFRESH_COOKIE = "area_refresh";
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };
const CSRF_ORIGIN_DENIED = {
  code: "CSRF_ORIGIN_DENIED",
  message: "Request origin not allowed",
};

export interface CookieResponse {
  cookie(
    name: string,
    value: string,
    options: {
      httpOnly: true;
      sameSite: "lax";
      secure: boolean;
      path: string;
      maxAge: number;
    },
  ): unknown;
}

interface SessionTransport {
  isMobile: boolean;
  isSecure: boolean;
}

export function getSessionTransport(
  headers: IncomingHttpHeaders,
  config: ConfigService,
): SessionTransport {
  const isMobile = headers["x-area-client"] === "mobile";
  const isSecure = config.get<string>("NODE_ENV") === "production";
  assertOrigin(config, headers, isMobile, isSecure);

  if (
    (isMobile && hasSessionCookie(headers.cookie)) ||
    (!isMobile && headers["x-area-client"] !== undefined)
  ) {
    throw new BadRequestException(INVALID_REQUEST);
  }

  return { isMobile, isSecure };
}

function hasSessionCookie(header: string | undefined): boolean {
  return (header?.split(";") ?? []).some((cookie) => {
    const name = cookie.split("=", 1)[0].trim();
    return name === ACCESS_COOKIE || name === REFRESH_COOKIE;
  });
}

function readBearer(authorization: string | undefined): string | undefined {
  return authorization?.match(/^Bearer +(\S+)$/i)?.[1];
}

export function getAccessToken(
  headers: IncomingHttpHeaders,
): string | undefined {
  const client = headers["x-area-client"];
  const hasBearer = headers.authorization !== undefined;
  if (
    (client !== undefined && client !== "mobile") ||
    ((hasBearer || client === "mobile") && hasSessionCookie(headers.cookie))
  ) {
    throw new BadRequestException(INVALID_REQUEST);
  }
  return hasBearer
    ? readBearer(headers.authorization)
    : readCookie(headers.cookie, ACCESS_COOKIE);
}

export function getRefreshToken(
  input: RefreshSessionDto,
  headers: IncomingHttpHeaders,
  transport: SessionTransport,
): string {
  if (transport.isMobile) {
    if (
      headers.authorization !== undefined ||
      headers.cookie !== undefined ||
      input.refreshToken === undefined
    ) {
      throw new BadRequestException(INVALID_REQUEST);
    }
    return input.refreshToken;
  }

  assertWebRequest(input, headers);
  const token = readCookie(headers.cookie, REFRESH_COOKIE);
  if (!token) {
    throw new SessionExpiredException();
  }
  return token;
}

export function getLogoutProofs(
  input: RefreshSessionDto,
  headers: IncomingHttpHeaders,
  transport: SessionTransport,
): SessionProofs {
  if (!transport.isMobile) {
    assertWebRequest(input, headers);
    return {
      accessToken: readCookie(headers.cookie, ACCESS_COOKIE),
      refreshToken: readCookie(headers.cookie, REFRESH_COOKIE),
    };
  }

  if (
    headers.cookie !== undefined ||
    (hasBody(headers) && !input.refreshToken)
  ) {
    throw new BadRequestException(INVALID_REQUEST);
  }
  const bearer = readBearer(headers.authorization);
  if (headers.authorization !== undefined && !bearer) {
    throw new BadRequestException(INVALID_REQUEST);
  }
  return { accessToken: bearer, refreshToken: input.refreshToken };
}

// Le pipe transforme aussi un corps absent en DTO vide.
function hasBody(headers: IncomingHttpHeaders): boolean {
  return (
    Number(headers["content-length"]) > 0 ||
    headers["transfer-encoding"] !== undefined
  );
}

function assertWebRequest(
  input: RefreshSessionDto,
  headers: IncomingHttpHeaders,
): void {
  if (
    headers.authorization !== undefined ||
    input.refreshToken !== undefined ||
    hasBody(headers)
  ) {
    throw new BadRequestException(INVALID_REQUEST);
  }
}

function readCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  const cookies = header?.split(";") ?? [];
  const matches = cookies.filter(
    (cookie) => cookie.split("=", 1)[0].trim() === name,
  );
  if (matches.length > 1) {
    throw new BadRequestException(INVALID_REQUEST);
  }
  const cookie = matches.at(0)?.trim();
  if (cookie !== undefined && !cookie.startsWith(`${name}=`)) {
    throw new BadRequestException(INVALID_REQUEST);
  }
  return cookie?.slice(name.length + 1);
}

export function assertPrivateOrigin(
  headers: IncomingHttpHeaders,
  config: ConfigService,
): void {
  const hasCookie = hasSessionCookie(headers.cookie);
  if (!hasCookie && headers.authorization === undefined) {
    return;
  }
  // Le transport dépend des preuves reçues, même si le mode mobile est forgé.
  const isMobile = !hasCookie;
  assertOrigin(
    config,
    headers,
    isMobile,
    config.get<string>("NODE_ENV") === "production",
  );
}

function assertOrigin(
  config: ConfigService,
  headers: IncomingHttpHeaders,
  isMobile: boolean,
  isSecure: boolean,
): void {
  const hasBrowserContext = [
    "origin",
    "referer",
    "sec-fetch-site",
    "sec-fetch-mode",
    "sec-fetch-dest",
    "sec-fetch-user",
  ].some((name) => headers[name] !== undefined);
  if (
    (!isMobile || hasBrowserContext) &&
    headers.origin !== getWebOrigin(config, isSecure)
  ) {
    throw new ForbiddenException(CSRF_ORIGIN_DENIED);
  }
}

function getWebOrigin(config: ConfigService, isSecure: boolean): string {
  const configured = config.get<unknown>("WEB_ORIGIN");
  const origin = typeof configured === "string" ? URL.parse(configured) : null;
  if (
    !origin ||
    (origin.protocol !== "https:" &&
      (isSecure || origin.protocol !== "http:")) ||
    origin.href !== `${origin.origin}/`
  ) {
    throw new InternalServerErrorException(INTERNAL_ERROR);
  }
  return origin.origin;
}

export function presentSession(
  response: CookieResponse,
  session: SessionTransport & {
    user: CurrentUserDto;
    tokens: SessionTokensDto;
  },
  refreshMaxAgeMs: number,
): SessionDto {
  const { user, tokens, isMobile, isSecure } = session;
  if (isMobile) {
    return { user, tokens };
  }

  writeSessionCookies(
    response,
    isSecure,
    {
      value: tokens.accessToken,
      maxAge: Math.min(tokens.expiresIn * 1_000, refreshMaxAgeMs),
    },
    { value: tokens.refreshToken, maxAge: refreshMaxAgeMs },
  );
  return { user };
}

export function clearSessionCookies(
  response: CookieResponse,
  isSecure: boolean,
): void {
  const expired = { value: "", maxAge: 0 };
  writeSessionCookies(response, isSecure, expired, expired);
}

function writeSessionCookies(
  response: CookieResponse,
  isSecure: boolean,
  access: { value: string; maxAge: number },
  refresh: { value: string; maxAge: number },
): void {
  const options = {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
  } as const;
  response.cookie(ACCESS_COOKIE, access.value, {
    ...options,
    path: "/api",
    maxAge: access.maxAge,
  });
  response.cookie(REFRESH_COOKIE, refresh.value, {
    ...options,
    path: "/api/auth",
    maxAge: refresh.maxAge,
  });
}
