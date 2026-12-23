import type { IncomingHttpHeaders } from "node:http";
import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from "@nestjs/common";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AccountConfirmationResendService } from "./accountConfirmationResend.service";
import { AuthService } from "./auth.service";
import { ConfirmAccountDto } from "./dto/confirmAccount.dto";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { RegisteredUserDto } from "./dto/registeredUser.dto";
import { ResendConfirmationDto } from "./dto/resendConfirmation.dto";

import { SessionDto } from "./dto/session.dto";
import {
  ACCESS_COOKIE,
  LocalLoginService,
  REFRESH_COOKIE,
} from "./localLogin.service";
import { SESSION_TTL_MS } from "./session/session.service";

interface CookieResponse {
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

@Controller("api/auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly accountConfirmationService: AccountConfirmationService,
    private readonly accountConfirmationResendService: AccountConfirmationResendService,
    private readonly localLogin: LocalLoginService,
  ) {}

  @Post("register")
  register(@Body() input: RegisterDto): Promise<RegisteredUserDto> {
    return this.authService.register(input);
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async login(
    @Body() input: LoginDto,
    @Headers() headers: IncomingHttpHeaders,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<SessionDto> {
    const { user, tokens, isMobile, isSecure } = await this.localLogin.login(
      input,
      headers,
    );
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
      maxAge: SESSION_TTL_MS,
    });
    return { user };
  }

  @Post("confirm")
  @HttpCode(HttpStatus.NO_CONTENT)
  confirm(@Body() input: ConfirmAccountDto): Promise<void> {
    return this.accountConfirmationService.confirm(input.token);
  }

  @Post("confirm/resend")
  @HttpCode(HttpStatus.ACCEPTED)
  resendConfirmation(@Body() input: ResendConfirmationDto): void {
    this.accountConfirmationResendService.enqueue(input.email);
  }
}
