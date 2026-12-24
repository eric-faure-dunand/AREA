import type { IncomingHttpHeaders } from "node:http";
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { INVALID_REQUEST } from "../../common/validation/apiValidation.pipe";
import {
  CurrentUserDto,
  SessionDto,
  SessionTokensDto,
} from "../dto/session.dto";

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

  const hasSessionCookie = headers.cookie?.split(";").some((cookie) => {
    const name = cookie.split("=", 1)[0].trim();
    return name === ACCESS_COOKIE || name === REFRESH_COOKIE;
  });
  if (
    (isMobile && hasSessionCookie) ||
    (!isMobile && headers["x-area-client"] !== undefined)
  ) {
    throw new BadRequestException(INVALID_REQUEST);
  }

  return { isMobile, isSecure };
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

  const options = {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
  } as const;
  response.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...options,
    path: "/api",
    maxAge: tokens.expiresIn * 1_000,
  });
  response.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...options,
    path: "/api/auth",
    maxAge: refreshMaxAgeMs,
  });
  return { user };
}
