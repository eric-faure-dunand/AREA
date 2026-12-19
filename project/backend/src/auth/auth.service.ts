import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";
import { users } from "../../db/schema";
import { DatabaseService } from "../database/database.service";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AccountConfirmationEmailService } from "./accountConfirmationEmail.service";
import { RegisterDto } from "./dto/register.dto";
import { RegisteredUserDto } from "./dto/registeredUser.dto";
import { PasswordService } from "./password/password.service";

const UNIQUE_VIOLATION = "23505";
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly passwordService: PasswordService,
    private readonly accountConfirmationService: AccountConfirmationService,
    private readonly accountConfirmationEmailService: AccountConfirmationEmailService,
  ) {}

  async register(input: RegisterDto): Promise<RegisteredUserDto> {
    const passwordHash = await this.passwordService
      .hash(input.password)
      .catch(() => {
        throw new InternalServerErrorException(INTERNAL_ERROR);
      });

    const user = await this.insertAccount(input, passwordHash);
    await this.sendConfirmation(user);
    return user;
  }

  private async sendConfirmation(user: RegisteredUserDto): Promise<void> {
    try {
      const token = await this.accountConfirmationService.issue(user.id);
      if (token !== null) {
        await this.accountConfirmationEmailService.send(user.email, token);
      }
    } catch {
      // L'inscription a déjà été persistée. Le renvoi permettra de reprendre.
      this.logger.warn(
        "Impossible d’envoyer la confirmation après inscription.",
      );
    }
  }

  private async insertAccount(
    input: RegisterDto,
    passwordHash: string,
  ): Promise<RegisteredUserDto> {
    try {
      const rows = await this.databaseService.db
        .insert(users)
        .values({
          email: input.email,
          username: input.username,
          passwordHash,
          locale: input.locale,
          confirmed: false,
        })
        .returning({ id: users.id, email: users.email });
      const user = rows.at(0);
      if (user) {
        return user;
      }
    } catch (error: unknown) {
      const cause = error instanceof DrizzleQueryError ? error.cause : error;
      if (cause instanceof DatabaseError && cause.code === UNIQUE_VIOLATION) {
        if (cause.constraint === "uq_users_email") {
          throw new ConflictException({
            code: "EMAIL_TAKEN",
            message: "Email already taken",
          });
        }
        if (cause.constraint === "uq_users_username") {
          throw new ConflictException({
            code: "USERNAME_TAKEN",
            message: "Username already taken",
          });
        }
      }
    }

    throw new InternalServerErrorException(INTERNAL_ERROR);
  }
}
