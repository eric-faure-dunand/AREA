import "reflect-metadata";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  CredentialDecryptionError,
  CredentialEncryptionService,
} from "../../src/credentialEncryption/credentialEncryption.service";

const FIRST_KEY = randomBytes(32).toString("base64url");
const SECOND_KEY = randomBytes(32).toString("base64url");
const CONTEXT = {
  userId: "c0a8012e-7f3b-4c1e-9d2a-5b6e7f8a9b0c",
  serviceId: "google",
  field: "accessToken",
};
const SECRET = "jeton-factice-ya29.a0AfH6SMB";

function service(keys: string, activeKey = "k1"): CredentialEncryptionService {
  return new CredentialEncryptionService(
    new ConfigService({
      TOKEN_ENCRYPTION_KEYS: keys,
      TOKEN_ENCRYPTION_ACTIVE_KEY: activeKey,
    }),
  );
}

const current = service(`k1:${FIRST_KEY}`);

function flipCharacter(stored: string, partIndex: number): string {
  const parts = stored.split(":");
  const part = parts[partIndex];
  const replacement = part.startsWith("A") ? "B" : "A";
  parts[partIndex] = replacement + part.slice(1);
  return parts.join(":");
}

function flipByte(stored: string, partIndex: number): string {
  const parts = stored.split(":");
  const bytes = Buffer.from(parts[partIndex], "base64url");
  bytes[0] ^= 1;
  parts[partIndex] = bytes.toString("base64url");
  return parts.join(":");
}

function assertRefused(action: () => unknown): void {
  assert.throws(action, (error: unknown) => {
    assert.ok(error instanceof CredentialDecryptionError);
    assert.equal(String(error).includes(SECRET), false);
    return true;
  });
}

function assertConfigurationRejected(action: () => unknown): void {
  assert.throws(action, (error: unknown) => {
    assert.ok(error instanceof InternalServerErrorException);
    assert.deepEqual(error.getResponse(), {
      code: "INTERNAL_ERROR",
      message: "Internal error",
    });
    return true;
  });
}

describe("CredentialEncryptionService : chiffrement", () => {
  it("retrouve la valeur d'origine", () => {
    const stored = current.encrypt(SECRET, CONTEXT);
    assert.equal(current.decrypt(stored, CONTEXT), SECRET);
  });

  it("stocke le format v1 sans la valeur en clair", () => {
    const stored = current.encrypt(SECRET, CONTEXT);
    assert.match(
      stored,
      /^v1:k1:[A-Za-z0-9_-]{16}:[A-Za-z0-9_-]+:[A-Za-z0-9_-]{22}$/,
    );
    assert.equal(stored.includes(SECRET), false);
    assert.equal(
      stored.includes(Buffer.from(SECRET).toString("base64url")),
      false,
    );
  });

  it("tire un nonce différent à chaque chiffrement", () => {
    const first = current.encrypt(SECRET, CONTEXT);
    const second = current.encrypt(SECRET, CONTEXT);
    assert.notEqual(first, second);
    assert.notEqual(first.split(":")[2], second.split(":")[2]);
  });
});

describe("CredentialEncryptionService : altération", () => {
  const stored = current.encrypt(SECRET, CONTEXT);

  for (const [name, index] of [
    ["le nonce", 2],
    ["le chiffré", 3],
    ["le tag", 4],
  ] as const) {
    it(`refuse un octet modifié dans ${name}`, () => {
      assertRefused(() => current.decrypt(flipByte(stored, index), CONTEXT));
    });
  }

  it("refuse un identifiant de clé modifié", () => {
    assertRefused(() => current.decrypt(flipCharacter(stored, 1), CONTEXT));
  });

  for (const [name, context] of [
    ["un autre utilisateur", { ...CONTEXT, userId: randomBytes(8).join("") }],
    ["un autre service", { ...CONTEXT, serviceId: "github" }],
    ["une autre colonne", { ...CONTEXT, field: "refreshToken" }],
  ] as const) {
    it(`refuse un chiffré recopié vers ${name}`, () => {
      assertRefused(() => current.decrypt(stored, context));
    });
  }

  for (const malformed of [
    "",
    "jeton-en-clair",
    stored.replace(/^v1/, "v2"),
    `${stored}:extra`,
    stored.split(":").slice(0, 4).join(":"),
    `${stored}=`,
  ]) {
    it(`refuse une valeur mal formée (${malformed.slice(0, 12)}…)`, () => {
      assertRefused(() => current.decrypt(malformed, CONTEXT));
    });
  }
});

describe("CredentialEncryptionService : clés", () => {
  it("refuse de déchiffrer avec une autre clé sous le même identifiant", () => {
    const stored = current.encrypt(SECRET, CONTEXT);
    const otherKey = service(`k1:${SECOND_KEY}`);
    assertRefused(() => otherKey.decrypt(stored, CONTEXT));
  });

  it("chiffre avec la clé active et lit encore l'ancienne après rotation", () => {
    const old = current.encrypt(SECRET, CONTEXT);
    const rotated = service(`k2:${SECOND_KEY},k1:${FIRST_KEY}`, "k2");
    const fresh = rotated.encrypt(SECRET, CONTEXT);
    assert.equal(fresh.split(":")[1], "k2");
    assert.equal(rotated.decrypt(old, CONTEXT), SECRET);
    assert.equal(rotated.decrypt(fresh, CONTEXT), SECRET);
  });

  it("distingue les chiffrés de la clé active de ceux d'une ancienne clé", () => {
    const old = current.encrypt(SECRET, CONTEXT);
    const rotated = service(`k2:${SECOND_KEY},k1:${FIRST_KEY}`, "k2");
    assert.equal(rotated.usesActiveKey(old), false);
    assert.equal(rotated.usesActiveKey(rotated.encrypt(SECRET, CONTEXT)), true);
    assert.equal(rotated.usesActiveKey("jeton-en-clair"), false);
    assertConfigurationRejected(() =>
      service(`k1:${FIRST_KEY}`, "k2").usesActiveKey(old),
    );
  });

  it("refuse un chiffré dont la clé a été retirée", () => {
    const old = current.encrypt(SECRET, CONTEXT);
    const withoutOldKey = service(`k2:${SECOND_KEY}`, "k2");
    assertRefused(() => withoutOldKey.decrypt(old, CONTEXT));
  });

  for (const [name, keys, activeKey] of [
    ["sans clé", "", "k1"],
    ["clé trop courte", `k1:${FIRST_KEY.slice(1)}`, "k1"],
    ["clé non canonique", `k1:${FIRST_KEY.slice(0, 42)}+`, "k1"],
    ["identifiant vide", `:${FIRST_KEY}`, "k1"],
    ["identifiant invalide", `k 1:${FIRST_KEY}`, "k 1"],
    ["identifiant en double", `k1:${FIRST_KEY},k1:${SECOND_KEY}`, "k1"],
    ["clé active absente", `k1:${FIRST_KEY}`, "k2"],
  ] as const) {
    it(`refuse une configuration invalide : ${name}`, () => {
      assertConfigurationRejected(() =>
        service(keys, activeKey).encrypt(SECRET, CONTEXT),
      );
    });
  }

  it("refuse de déchiffrer sans configuration de clé", () => {
    const stored = current.encrypt(SECRET, CONTEXT);
    assertConfigurationRejected(() =>
      new CredentialEncryptionService(new ConfigService({})).decrypt(
        stored,
        CONTEXT,
      ),
    );
  });
});
