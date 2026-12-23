// Vérifie le contrat Argon2id et l'accès au service par injection NestJS.
import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Test } from "@nestjs/testing";
import argon2 = require("argon2");
import { PasswordModule } from "../../../src/auth/password/password.module";
import { PasswordService } from "../../../src/auth/password/password.service";

describe("PasswordService", () => {
  const service = new PasswordService();

  it("encode les paramètres Argon2id sans stocker le mot de passe en clair", async () => {
    const password = "Mot de passe fictif";
    const passwordHash = await service.hash(password);

    assert.match(passwordHash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    assert.equal(passwordHash.includes(password), false);
    assert.equal(await service.verify(password, passwordHash), true);
    assert.equal(
      await service.verify("Mot de passe différent", passwordHash),
      false,
    );
  });

  it("produit deux hashes différents et vérifiables pour le même mot de passe", async () => {
    const password = "Mot de passe à saler";
    const firstHash = await service.hash(password);
    const secondHash = await service.hash(password);

    assert.notEqual(firstHash, secondHash);
    assert.equal(await service.verify(password, firstHash), true);
    assert.equal(await service.verify(password, secondHash), true);
  });

  it("préserve les espaces, la casse et les caractères Unicode", async () => {
    const password = "  Été Clé \u{1F510}  ";
    const passwordHash = await service.hash(password);

    assert.equal(await service.verify(password, passwordHash), true);
    for (const alteredPassword of [
      password.trim(),
      password.toLowerCase(),
      password.normalize("NFD"),
    ]) {
      assert.equal(await service.verify(alteredPassword, passwordHash), false);
    }
  });

  it("signale un hash invalide ou non pris en charge sans exposer sa valeur", async () => {
    for (const passwordHash of [
      "hash-invalide-factice",
      "$argon2id$hash-invalide-factice",
      "$argon2i$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA",
    ]) {
      await assert.rejects(
        service.verify("mot de passe factice", passwordHash),
        (error: unknown) => {
          assert.ok(error instanceof Error);
          assert.equal(error.message, "Password verification failed");
          assert.equal(error.cause, undefined);
          return true;
        },
      );
    }
  });

  it("masque les détails d'un échec technique du hachage", async (context) => {
    const password = "mot-de-passe-factice";
    context.mock.method(argon2, "hash", () =>
      Promise.reject(new Error(`Détail natif : ${password}`)),
    );

    await assert.rejects(service.hash(password), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message, "Password hashing failed");
      assert.equal(error.cause, undefined);
      return true;
    });
  });
});

it("exporte PasswordService pour les modules qui importent PasswordModule", async () => {
  const consumer = Symbol("PasswordConsumer");
  const moduleRef = await Test.createTestingModule({
    imports: [PasswordModule],
    providers: [
      {
        provide: consumer,
        inject: [PasswordService],
        useFactory: (service: PasswordService) => service,
      },
    ],
  }).compile();

  try {
    assert.equal(moduleRef.get(consumer), moduleRef.get(PasswordService));
  } finally {
    await moduleRef.close();
  }
});
