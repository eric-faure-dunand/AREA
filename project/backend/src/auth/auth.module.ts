import { Module, OnModuleInit } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { INVALID_REQUEST } from "../common/validation/apiValidation.pipe";
import { DatabaseModule } from "../database/database.module";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { PasswordModule } from "./password/password.module";

/** Fournit la logique métier des comptes et de l'authentification. */
@Module({
  imports: [DatabaseModule, PasswordModule],
  controllers: [AuthController],
  providers: [AuthService, AccountConfirmationService],
  exports: [AuthService, AccountConfirmationService],
})
export class AuthModule implements OnModuleInit {
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  onModuleInit(): void {
    const adapter = this.adapterHost.httpAdapter;
    if (!adapter) {
      return;
    }

    // Nest installe le parseur avant ce hook et son gestionnaire d'erreurs après.
    adapter.use(
      /^\/api\/auth\/register\/?$/i,
      (
        error: unknown,
        request: { method: string; is(type: string): unknown },
        response: unknown,
        next: (error: unknown) => void,
      ) => {
        if (
          request.method === "POST" &&
          request.is("application/json") &&
          error instanceof SyntaxError &&
          "type" in error &&
          error.type === "entity.parse.failed" &&
          "status" in error &&
          error.status === 400
        ) {
          adapter.reply(response, INVALID_REQUEST, 400);
          return;
        }
        next(error);
      },
    );
  }
}
