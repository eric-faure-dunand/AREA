import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AuthService } from "./auth.service";
import { ConfirmAccountDto } from "./dto/confirmAccount.dto";
import { RegisterDto } from "./dto/register.dto";
import { RegisteredUserDto } from "./dto/registeredUser.dto";

@Controller("api/auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly accountConfirmationService: AccountConfirmationService,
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
}
