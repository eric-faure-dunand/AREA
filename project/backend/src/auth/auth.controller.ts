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
import { LocalLoginService } from "./localLogin.service";
import { SESSION_TTL_MS } from "./session/session.service";
import { CookieResponse, presentSession } from "./session/sessionHttp";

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
    const session = await this.localLogin.login(input, headers);
    return presentSession(response, session, SESSION_TTL_MS);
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
