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
import {
  Public,
  SessionRevocation,
} from "../common/auth/sessionPolicy.decorator";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AccountConfirmationResendService } from "./accountConfirmationResend.service";
import { AuthService } from "./auth.service";
import { ConfirmAccountDto } from "./dto/confirmAccount.dto";
import { LoginDto } from "./dto/login.dto";
import { RefreshSessionDto } from "./dto/refreshSession.dto";
import { RegisterDto } from "./dto/register.dto";
import { RegisteredUserDto } from "./dto/registeredUser.dto";
import { ResendConfirmationDto } from "./dto/resendConfirmation.dto";
import { SessionDto } from "./dto/session.dto";
import { SESSION_TTL_MS } from "./session/session.service";
import {
  clearSessionCookies,
  CookieResponse,
  presentSession,
} from "./session/sessionHttp";
import { SessionHttpService } from "./sessionHttp.service";

@Controller("api/auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly accountConfirmationService: AccountConfirmationService,
    private readonly accountConfirmationResendService: AccountConfirmationResendService,
    private readonly sessions: SessionHttpService,
  ) {}

  @Public()
  @Post("register")
  register(@Body() input: RegisterDto): Promise<RegisteredUserDto> {
    return this.authService.register(input);
  }

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async login(
    @Body() input: LoginDto,
    @Headers() headers: IncomingHttpHeaders,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<SessionDto> {
    const session = await this.sessions.login(input, headers);
    return presentSession(response, session, SESSION_TTL_MS);
  }

  @Public()
  @Post("token")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async refresh(
    @Body() input: RefreshSessionDto,
    @Headers() headers: IncomingHttpHeaders,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<SessionDto> {
    const session = await this.sessions.refresh(input, headers);
    const remainingMs = Math.max(0, session.expiresAt.getTime() - Date.now());
    return presentSession(response, session, remainingMs);
  }

  @SessionRevocation()
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async logout(
    @Body() input: RefreshSessionDto,
    @Headers() headers: IncomingHttpHeaders,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    const transport = await this.sessions.logout(input, headers);
    if (!transport.isMobile) {
      clearSessionCookies(response, transport.isSecure);
    }
  }

  @Public()
  @Post("confirm")
  @HttpCode(HttpStatus.NO_CONTENT)
  confirm(@Body() input: ConfirmAccountDto): Promise<void> {
    return this.accountConfirmationService.confirm(input.token);
  }

  @Public()
  @Post("confirm/resend")
  @HttpCode(HttpStatus.ACCEPTED)
  resendConfirmation(@Body() input: ResendConfirmationDto): void {
    this.accountConfirmationResendService.enqueue(input.email);
  }
}
