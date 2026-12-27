import { Module, OnModuleInit } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AbstractHttpAdapter, APP_GUARD, HttpAdapterHost } from "@nestjs/core";
import { INVALID_REQUEST } from "../common/validation/apiValidation.pipe";
import { DatabaseModule } from "../database/database.module";
import { MailModule } from "../mail/mail.module";
import { AccountConfirmationEmailService } from "./accountConfirmationEmail.service";
import { AccountConfirmationResendService } from "./accountConfirmationResend.service";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { CurrentUserService } from "./currentUser.service";
import { MeController } from "./me.controller";
import { PasswordModule } from "./password/password.module";
import { SessionService } from "./session/session.service";
import { SessionGuard } from "./session/session.guard";
import { SessionAccessTokenService } from "./session/sessionAccessToken.service";
import { SessionAuthenticationService } from "./session/sessionAuthentication.service";
import { SessionHttpService } from "./sessionHttp.service";

export { CurrentSession } from "./session/currentSession.decorator";
export type { SessionIdentity } from "./session/sessionAccessToken.service";

/** Fournit la logique métier des comptes et de l'authentification. */
@Module({
  imports: [ConfigModule, DatabaseModule, PasswordModule, MailModule],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    SessionHttpService,
    CurrentUserService,
    AccountConfirmationService,
    AccountConfirmationEmailService,
    AccountConfirmationResendService,
    SessionService,
    SessionAccessTokenService,
    SessionAuthenticationService,
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [
    AuthService,
    AccountConfirmationService,
    SessionService,
    SessionAccessTokenService,
  ],
})
export class AuthModule implements OnModuleInit {
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  onModuleInit(): void {
    // Indéfini quand l'application tourne sans serveur HTTP, malgré son type.
    const adapter = this.adapterHost.httpAdapter as
      AbstractHttpAdapter | undefined;
    if (!adapter) {
      return;
    }

    // Nest installe le parseur avant ce hook et son gestionnaire d'erreurs après.
    adapter.use(
      /^\/api\/auth\/(?:register|login|token|logout|confirm(?:\/resend)?)\/?$/i,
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
          adapter.setHeader(response, "Cache-Control", "no-store");
          adapter.reply(response, INVALID_REQUEST, 400);
          return;
        }
        next(error);
      },
    );
  }
}
