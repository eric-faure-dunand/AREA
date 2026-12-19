import { setImmediate } from "node:timers/promises";
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
} from "@nestjs/common";
import { eq } from "drizzle-orm";
import { users } from "../../db/schema";
import { DatabaseService } from "../database/database.service";
import { AccountConfirmationService } from "./accountConfirmation.service";
import { AccountConfirmationEmailService } from "./accountConfirmationEmail.service";

const QUEUE_CAPACITY = 32;
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

@Injectable()
export class AccountConfirmationResendService implements OnModuleDestroy {
  private readonly logger = new Logger(AccountConfirmationResendService.name);
  private readonly requests: string[] = [];
  private worker?: Promise<void>;
  private isClosing = false;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly accountConfirmationService: AccountConfirmationService,
    private readonly accountConfirmationEmailService: AccountConfirmationEmailService,
  ) {}

  enqueue(email: string): void {
    if (this.isClosing || this.requests.length >= QUEUE_CAPACITY) {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }

    this.requests.push(email);
    this.worker ??= this.drain();
  }

  async onModuleDestroy(): Promise<void> {
    this.isClosing = true;
    this.requests.length = 0;
    await this.worker;
  }

  private async drain(): Promise<void> {
    while (this.requests.length > 0) {
      // Laisse Nest terminer la réponse avant de rechercher le compte.
      await setImmediate();
      const email = this.requests.at(0);
      if (email === undefined) {
        break;
      }
      try {
        await this.resend(email);
      } catch {
        this.logger.warn(
          "Impossible de traiter une demande de renvoi de confirmation.",
        );
      } finally {
        // La demande en cours compte dans la capacité jusqu'à sa fin.
        this.requests.shift();
      }
    }
    this.worker = undefined;
  }

  private async resend(email: string): Promise<void> {
    const accounts = await this.databaseService.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    const account = accounts.at(0);
    if (!account) {
      return;
    }

    const token = await this.accountConfirmationService.resend(account.id);
    if (token !== null) {
      await this.accountConfirmationEmailService.send(email, token);
    }
  }
}
