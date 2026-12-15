import { Module } from "@nestjs/common";
import { PasswordService } from "./password.service";

/** Fournit le hachage et la vérification des mots de passe locaux. */
@Module({
  providers: [PasswordService],
  exports: [PasswordService],
})
export class PasswordModule {}
