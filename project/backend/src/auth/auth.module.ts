import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { AuthService } from "./auth.service";
import { PasswordModule } from "./password/password.module";

/** Fournit la logique métier des comptes et de l'authentification. */
@Module({
  imports: [DatabaseModule, PasswordModule],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
