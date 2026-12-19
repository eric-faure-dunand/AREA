import { isIP } from "node:net";
import { domainToASCII } from "node:url";
import { Injectable, OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { isEmail, isFQDN } from "class-validator";
import { createTransport, SMTPSentMessageInfo, Transporter } from "nodemailer";

const SMTP_SETUP_TIMEOUT_MS = 5_000;
const SMTP_SOCKET_TIMEOUT_MS = 10_000;
const INVALID_CONFIGURATION = "SMTP configuration is missing or invalid";
const SEND_FAILED = "SMTP send failed";

function mailboxKey(address: string): string {
  const separator = address.lastIndexOf("@");
  const localPart = address.slice(0, separator);
  const domain = address.slice(separator + 1);
  // Nodemailer peut retirer les guillemets ou convertir le domaine en IDNA.
  const mailbox = localPart.startsWith('"')
    ? localPart.slice(1, -1).replace(/\\(.)/g, "$1")
    : localPart;
  return `${mailbox}@${domainToASCII(domain) || domain.toLowerCase()}`;
}

@Injectable()
export class MailService implements OnApplicationShutdown {
  private smtp?: {
    transport: Transporter<SMTPSentMessageInfo>;
    from: string;
  };

  constructor(private readonly config: ConfigService) {}

  /** Se résout quand le relais SMTP accepte le message. */
  async sendText(message: {
    to: string;
    subject: string;
    text: string;
  }): Promise<void> {
    if (!isEmail(message.to)) {
      throw new Error("Invalid mail recipient");
    }

    const { transport, from } = (this.smtp ??= this.createSmtpTransport());
    try {
      const { accepted, rejected } = await transport.sendMail({
        from,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
      if (
        accepted.length === 1 &&
        rejected.length === 0 &&
        isEmail(accepted[0]) &&
        mailboxKey(accepted[0]) === mailboxKey(message.to)
      ) {
        return;
      }
    } catch {
      // L'erreur du relais peut contenir des adresses ou des données SMTP.
    }
    throw new Error(SEND_FAILED);
  }

  onApplicationShutdown(): void {
    this.smtp?.transport.close();
  }

  private createSmtpTransport(): NonNullable<MailService["smtp"]> {
    const host = this.config.get<string>("SMTP_HOST")?.trim();
    const portText = this.config.get<string>("SMTP_PORT")?.trim();
    const port = Number(portText);
    const from = this.config.get<string>("MAIL_FROM")?.trim();
    const user = this.config.get<string>("SMTP_USER");
    const pass = this.config.get<string>("SMTP_PASSWORD");
    const isSecure = this.readBoolean("SMTP_SECURE");
    const shouldRequireTls = this.readBoolean("SMTP_REQUIRE_TLS");
    const hasTls = isSecure || shouldRequireTls;
    const isProduction = this.config.get<string>("NODE_ENV") === "production";

    if (
      !host ||
      !(isIP(host) || isFQDN(host, { require_tld: false })) ||
      !portText ||
      !/^\d+$/.test(portText) ||
      port < 1 ||
      port > 65_535 ||
      !from ||
      !isEmail(from) ||
      Boolean(user) !== Boolean(pass) ||
      (user && !hasTls) ||
      (isProduction && (!hasTls || !user))
    ) {
      throw new Error(INVALID_CONFIGURATION);
    }

    try {
      return {
        from,
        transport: createTransport({
          host,
          port,
          secure: isSecure,
          requireTLS: shouldRequireTls,
          auth: user && pass ? { user, pass } : undefined,
          tls: { rejectUnauthorized: true },
          connectionTimeout: SMTP_SETUP_TIMEOUT_MS,
          greetingTimeout: SMTP_SETUP_TIMEOUT_MS,
          dnsTimeout: SMTP_SETUP_TIMEOUT_MS,
          socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
          logger: false,
          debug: false,
          disableFileAccess: true,
          disableUrlAccess: true,
        }),
      };
    } catch {
      throw new Error(INVALID_CONFIGURATION);
    }
  }

  private readBoolean(key: string): boolean {
    const value = this.config.get<string>(key)?.trim();
    if (value === undefined || value === "false") {
      return false;
    }
    if (value === "true") {
      return true;
    }
    throw new Error(INVALID_CONFIGURATION);
  }
}
