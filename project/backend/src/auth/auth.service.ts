import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from "@nestjs/common";
import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";
import { users } from "../../db/schema";
import { DatabaseService } from "../database/database.service";
import { RegisterDto } from "./dto/register.dto";
import { RegisteredUserDto } from "./dto/registeredUser.dto";
import { PasswordService } from "./password/password.service";

const UNIQUE_VIOLATION = "23505";
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

@Injectable()
export class AuthService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly passwordService: PasswordService,
  ) {}

  async register(input: RegisterDto): Promise<RegisteredUserDto> {
    const passwordHash = await this.passwordService
      .hash(input.password)
      .catch(() => {
        throw new InternalServerErrorException(INTERNAL_ERROR);
      });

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
