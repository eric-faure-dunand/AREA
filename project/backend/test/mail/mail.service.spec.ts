// Vérifie la configuration et l'envoi sans ouvrir de connexion SMTP.
import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it, mock, TestContext } from "node:test";
import { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import nodemailer = require("nodemailer");
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { MailModule } from "../../src/mail/mail.module";
import { MailService } from "../../src/mail/mail.service";

const LOCAL_CONFIG = {
  SMTP_HOST: "mailpit",
  SMTP_PORT: "1025",
  MAIL_FROM: "sender@example.test",
};
const MESSAGE = {
  to: "recipient@example.test",
  subject: "Sujet factice",
  text: "Contenu confidentiel factice",
};

function configService(config: Record<string, string>) {
  return { get: (name: string) => config[name] };
}

async function createMailModule(config: Record<string, string>) {
  return Test.createTestingModule({ imports: [MailModule] })
    .overrideProvider(ConfigService)
    .useValue(configService(config))
    .compile();
}

function mockTransport(context: TestContext) {
  const sendMail = mock.fn<
    (message: unknown) => Promise<{ accepted: string[]; rejected: string[] }>
  >(() => Promise.resolve({ accepted: [MESSAGE.to], rejected: [] }));
  const close = mock.fn();
  const create = context.mock.method(nodemailer, "createTransport", () => ({
    sendMail,
    close,
  }));
  return { create, sendMail, close };
}

describe("MailService", () => {
  it("injecte le service et réutilise le transport Mailpit créé au premier envoi", async (context) => {
    const { create, sendMail, close } = mockTransport(context);
    const moduleRef = await createMailModule(LOCAL_CONFIG);
    try {
      const service = moduleRef.get(MailService);
      assert.equal(create.mock.callCount(), 0);
      await service.sendText(MESSAGE);
      await service.sendText({ ...MESSAGE, subject: "Autre sujet" });

      assert.equal(create.mock.callCount(), 1);
      assert.deepEqual(create.mock.calls[0].arguments[0], {
        host: "mailpit",
        port: 1025,
        secure: false,
        requireTLS: false,
        auth: undefined,
        tls: { rejectUnauthorized: true },
        connectionTimeout: 5_000,
        greetingTimeout: 5_000,
        dnsTimeout: 5_000,
        socketTimeout: 10_000,
        logger: false,
        debug: false,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      assert.deepEqual(
        sendMail.mock.calls.map((call) => call.arguments),
        [
          [{ from: LOCAL_CONFIG.MAIL_FROM, ...MESSAGE }],
          [
            {
              from: LOCAL_CONFIG.MAIL_FROM,
              ...MESSAGE,
              subject: "Autre sujet",
            },
          ],
        ],
      );
    } finally {
      await moduleRef.close();
    }
    assert.equal(close.mock.callCount(), 1);
  });

  it("accepte un relais authentifié avec TLS direct ou STARTTLS obligatoire", async (context) => {
    const { create } = mockTransport(context);
    for (const isSecure of [true, false]) {
      const moduleRef = await createMailModule({
        ...LOCAL_CONFIG,
        NODE_ENV: "production",
        SMTP_HOST: "smtp.example.test",
        SMTP_PORT: isSecure ? "465" : "587",
        SMTP_SECURE: String(isSecure),
        SMTP_REQUIRE_TLS: String(!isSecure),
        SMTP_USER: "smtp-user",
        SMTP_PASSWORD: "mot-de-passe-factice",
      });
      try {
        await moduleRef.get(MailService).sendText(MESSAGE);
        const [options] = create.mock.calls.at(-1)?.arguments ?? [];
        assert.ok(typeof options === "object");
        assert.deepEqual(options, {
          ...options,
          secure: isSecure,
          requireTLS: !isSecure,
          auth: { user: "smtp-user", pass: "mot-de-passe-factice" },
          tls: { rejectUnauthorized: true },
        });
      } finally {
        await moduleRef.close();
      }
    }
    assert.equal(create.mock.callCount(), 2);
  });

  it("refuse les configurations manquantes, invalides ou non sécurisées", async (context) => {
    const { create } = mockTransport(context);
    for (const config of [
      {},
      { ...LOCAL_CONFIG, SMTP_PORT: "65536" },
      { ...LOCAL_CONFIG, SMTP_PORT: "1e3" },
      { ...LOCAL_CONFIG, SMTP_HOST: "smtp://utilisateur:secret@example.test" },
      { ...LOCAL_CONFIG, SMTP_HOST: "smtp.example.test:587" },
      { ...LOCAL_CONFIG, SMTP_SECURE: "oui" },
      { ...LOCAL_CONFIG, MAIL_FROM: "expediteur invalide" },
      { ...LOCAL_CONFIG, SMTP_USER: "smtp-user" },
      { ...LOCAL_CONFIG, NODE_ENV: "production" },
      { ...LOCAL_CONFIG, NODE_ENV: "production", SMTP_REQUIRE_TLS: "true" },
      {
        ...LOCAL_CONFIG,
        SMTP_USER: "smtp-user",
        SMTP_PASSWORD: "secret-factice",
      },
    ]) {
      const moduleRef = await createMailModule(config);
      try {
        await assert.rejects(moduleRef.get(MailService).sendText(MESSAGE), {
          message: "SMTP configuration is missing or invalid",
        });
      } finally {
        await moduleRef.close();
      }
    }
    assert.equal(create.mock.callCount(), 0);
  });

  it("masque les rejets et les erreurs SMTP sans réessayer l'envoi", async (context) => {
    const { sendMail } = mockTransport(context);
    const moduleRef = await createMailModule(LOCAL_CONFIG);
    try {
      const service = moduleRef.get(MailService);
      sendMail.mock.mockImplementationOnce(() => {
        return Promise.reject(
          new Error(`${MESSAGE.to} ${MESSAGE.text} mot-de-passe-factice`),
        );
      });
      await assert.rejects(service.sendText(MESSAGE), (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, "SMTP send failed");
        assert.equal(error.cause, undefined);
        return true;
      });
      assert.equal(sendMail.mock.callCount(), 1);
    } finally {
      await moduleRef.close();
    }
  });

  it("reconnaît le destinataire accepté malgré la représentation SMTP du domaine", async (context) => {
    const { sendMail } = mockTransport(context);
    const moduleRef = await createMailModule(LOCAL_CONFIG);
    try {
      const service = moduleRef.get(MailService);
      for (const [to, accepted] of [
        [MESSAGE.to, MESSAGE.to],
        ['"Case+tag"@BÜCHER.test', "Case+tag@xn--bcher-kva.test"],
        ["É@xn--bcher-kva.test", "É@bücher.test"],
      ]) {
        sendMail.mock.mockImplementationOnce(() =>
          Promise.resolve({
            accepted: [accepted],
            rejected: [],
          }),
        );
        await service.sendText({ ...MESSAGE, to });
        assert.deepEqual(sendMail.mock.calls.at(-1)?.arguments, [
          { from: LOCAL_CONFIG.MAIL_FROM, ...MESSAGE, to },
        ]);
      }
    } finally {
      await moduleRef.close();
    }
  });

  for (const { description, accepted, rejected } of [
    { description: "aucun destinataire accepté", accepted: [], rejected: [] },
    {
      description: "un destinataire différent accepté",
      accepted: ["Recipient@example.test"],
      rejected: [],
    },
    {
      description: "un destinataire rejeté",
      accepted: [MESSAGE.to],
      rejected: ["other@example.test"],
    },
    {
      description: "plusieurs destinataires acceptés",
      accepted: [MESSAGE.to, "other@example.test"],
      rejected: [],
    },
  ]) {
    it(`refuse une réponse SMTP avec ${description}`, async (context) => {
      const { sendMail } = mockTransport(context);
      sendMail.mock.mockImplementationOnce(() =>
        Promise.resolve({ accepted, rejected }),
      );
      const moduleRef = await createMailModule(LOCAL_CONFIG);
      try {
        await assert.rejects(moduleRef.get(MailService).sendText(MESSAGE), {
          message: "SMTP send failed",
        });
        assert.equal(sendMail.mock.callCount(), 1);
      } finally {
        await moduleRef.close();
      }
    });
  }

  it("refuse une adresse invalide sans créer le transport ni tenter d'envoi", async (context) => {
    const { create, sendMail } = mockTransport(context);
    const moduleRef = await createMailModule(LOCAL_CONFIG);
    try {
      await assert.rejects(
        moduleRef.get(MailService).sendText({
          ...MESSAGE,
          to: "adresse invalide factice",
        }),
        { message: "Invalid mail recipient" },
      );
      assert.equal(create.mock.callCount(), 0);
      assert.equal(sendMail.mock.callCount(), 0);
    } finally {
      await moduleRef.close();
    }
  });

  it("laisse le backend démarrer et répondre à /health sans SMTP", async (context) => {
    const { create } = mockTransport(context);
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, MailModule],
    })
      .overrideProvider(ConfigService)
      .useValue(configService({}))
      .compile();
    const app: INestApplication<App> = moduleRef.createNestApplication();
    try {
      await app.init();
      await request(app.getHttpServer())
        .get("/health")
        .expect(200)
        .expect({ status: "ok" });
      assert.equal(create.mock.callCount(), 0);
    } finally {
      await app.close();
    }
  });
});
