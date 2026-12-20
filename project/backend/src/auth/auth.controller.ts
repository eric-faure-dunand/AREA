import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AccountConfirmationResendService } from "./accountConfirmationResend.service";
import { AuthService } from "./auth.service";
import { ConfirmAccountDto } from "./dto/confirmAccount.dto";
import { RegisterDto } from "./dto/register.dto";
import { RegisteredUserDto } from "./dto/registeredUser.dto";
import { ResendConfirmationDto } from "./dto/resendConfirmation.dto";

@Controller("api/auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly accountConfirmationService: AccountConfirmationService,
    private readonly accountConfirmationResendService: AccountConfirmationResendService,
  ) {}

  @Post("register")
  register(@Body() input: RegisterDto): Promise<RegisteredUserDto> {
    return this.authService.register(input);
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
