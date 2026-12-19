import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { AccountConfirmationEmailService } from "../../src/auth/accountConfirmationEmail.service";
import { AuthModule } from "../../src/auth/auth.module";
import { MailService } from "../../src/mail/mail.service";

const RECIPIENT = "alice@example.test";
const TOKEN = "factice+/?&=#";

async function setup(origin: string | undefined, environment = "production") {
  const sendText = mock.fn<MailService["sendText"]>(() => Promise.resolve());
  const config: Record<string, string | undefined> = {
    WEB_ORIGIN: origin,
    NODE_ENV: environment,
  };
  const moduleRef = await Test.createTestingModule({ imports: [AuthModule] })
    .overrideProvider(ConfigService)
    .useValue({ get: (name: string) => config[name] })
    .overrideProvider(MailService)
    .useValue({ sendText })
    .compile();
  return {
    moduleRef,
    sendText,
    service: moduleRef.get(AccountConfirmationEmailService),
  };
}

describe("AccountConfirmationEmailService", () => {
  it("envoie le lien encodé et indique sa validité dans un message anglais", async () => {
    const { moduleRef, sendText, service } = await setup(
      "https://area.example.test",
    );
    try {
      await service.send(RECIPIENT, TOKEN);
      assert.deepEqual(
        sendText.mock.calls.map(({ arguments: args }) => args),
        [
          [
            {
              to: RECIPIENT,
              subject: "Confirm your AREA account",
              text: "Confirm your AREA account by opening this link:\nhttps://area.example.test/confirm?token=factice%2B%2F%3F%26%3D%23\n\nThis link is valid for 24 hours.",
            },
          ],
        ],
      );
    } finally {
      await moduleRef.close();
    }
  });

  it("accepte une origine HTTP locale en développement", async () => {
    const { moduleRef, sendText, service } = await setup(
      "http://127.0.0.1:8081/",
      "development",
    );
    try {
      await service.send(RECIPIENT, "factice");
      assert.match(
        sendText.mock.calls[0].arguments[0].text,
        /http:\/\/127\.0\.0\.1:8081\/confirm\?token=factice/,
      );
    } finally {
      await moduleRef.close();
    }
  });

  it("rejette les configurations invalides avant l'envoi", async () => {
    for (const origin of [
      undefined,
      "/relative",
      "ftp://area.example.test",
      "http://area.example.test",
      "https://factice@area.example.test",
      "https://area.example.test/path",
      "https://area.example.test/?secret=factice",
      "https://area.example.test/#factice",
    ]) {
      const { moduleRef, sendText, service } = await setup(origin);
      try {
        await assert.rejects(service.send(RECIPIENT, TOKEN), {
          message: "WEB_ORIGIN must be a valid web origin",
        });
        assert.equal(sendText.mock.callCount(), 0);
      } finally {
        await moduleRef.close();
      }
    }
  });

  it("masque les données sensibles d'une erreur SMTP", async () => {
    const { moduleRef, sendText, service } = await setup(
      "https://area.example.test",
    );
    try {
      sendText.mock.mockImplementationOnce(({ text }) =>
        Promise.reject(new Error(text)),
      );
      await assert.rejects(service.send(RECIPIENT, TOKEN), (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, "Account confirmation email send failed");
        assert.equal(error.cause, undefined);
        return true;
      });
    } finally {
      await moduleRef.close();
    }
  });
});
