import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MailService } from "../mail/mail.service";

const INVALID_ORIGIN = "WEB_ORIGIN must be a valid web origin";
const SUBJECT = "Confirm your AREA account";

function confirmationText(link: string): string {
  return [
    "Confirm your AREA account by opening this link:",
    link,
    "",
    "This link is valid for 24 hours.",
  ].join("\n");
}

@Injectable()
export class AccountConfirmationEmailService {
  constructor(
    private readonly config: ConfigService,
    private readonly mailService: MailService,
  ) {}

  async send(to: string, token: string): Promise<void> {
    const link = new URL("/confirm", this.getWebOrigin());
    link.hash = new URLSearchParams({ token }).toString();
    try {
      await this.mailService.sendText({
        to,
        subject: SUBJECT,
        text: confirmationText(link.href),
      });
    } catch {
      throw new Error("Account confirmation email send failed");
    }
  }

  private getWebOrigin(): string {
    const configured = this.config.get<string>("WEB_ORIGIN");
    const origin = configured ? URL.parse(configured) : null;
    const isProduction = this.config.get<string>("NODE_ENV") === "production";

    if (
      !origin ||
      (origin.protocol !== "https:" &&
        (isProduction || origin.protocol !== "http:")) ||
      origin.href !== `${origin.origin}/`
    ) {
      throw new Error(INVALID_ORIGIN);
    }
    return origin.origin;
  }
}
