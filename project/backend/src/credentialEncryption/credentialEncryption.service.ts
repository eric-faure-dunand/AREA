import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const FORMAT_VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const KEY_BASE64URL_LENGTH = 43;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const STORED_PARTS = 5;
const KEY_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

export interface CredentialContext {
  userId: string;
  serviceId: string;
  field: string;
}

export class CredentialDecryptionError extends Error {
  constructor() {
    super("Stored credential cannot be decrypted");
    this.name = "CredentialDecryptionError";
  }
}

function decodeCanonical(value: string): Buffer | null {
  const decoded = Buffer.from(value, "base64url");
  return decoded.toString("base64url") === value ? decoded : null;
}

function decodeKey(encoded: string): Buffer | null {
  if (encoded.length !== KEY_BASE64URL_LENGTH) {
    return null;
  }
  const key = decodeCanonical(encoded);
  return key?.length === KEY_BYTES ? key : null;
}

function associatedData(keyId: string, context: CredentialContext): Buffer {
  return Buffer.from(
    JSON.stringify([
      FORMAT_VERSION,
      keyId,
      context.field,
      context.userId,
      context.serviceId,
    ]),
  );
}

@Injectable()
export class CredentialEncryptionService {
  constructor(private readonly config: ConfigService) {}

  encrypt(plaintext: string, context: CredentialContext): string {
    const { id: activeKeyId, key } = this.readActiveKey();
    const nonce = randomBytes(NONCE_BYTES);
    const cipher = createCipheriv(ALGORITHM, key, nonce, {
      authTagLength: TAG_BYTES,
    });
    cipher.setAAD(associatedData(activeKeyId, context));
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, "utf8"),
      cipher.final(),
    ]);
    return [
      FORMAT_VERSION,
      activeKeyId,
      nonce.toString("base64url"),
      ciphertext.toString("base64url"),
      cipher.getAuthTag().toString("base64url"),
    ].join(":");
  }

  usesActiveKey(stored: string): boolean {
    const [version, keyId] = stored.split(":");
    return version === FORMAT_VERSION && keyId === this.readActiveKey().id;
  }

  decrypt(stored: string, context: CredentialContext): string {
    const keys = this.readKeys();
    const parts = stored.split(":");
    if (parts.length !== STORED_PARTS || parts[0] !== FORMAT_VERSION) {
      throw new CredentialDecryptionError();
    }
    const [, keyId, encodedNonce, encodedCiphertext, encodedTag] = parts;
    const key = keys.get(keyId);
    const nonce = decodeCanonical(encodedNonce);
    const ciphertext = decodeCanonical(encodedCiphertext);
    const tag = decodeCanonical(encodedTag);
    if (
      key === undefined ||
      nonce?.length !== NONCE_BYTES ||
      ciphertext === null ||
      tag?.length !== TAG_BYTES
    ) {
      throw new CredentialDecryptionError();
    }
    try {
      const decipher = createDecipheriv(ALGORITHM, key, nonce, {
        authTagLength: TAG_BYTES,
      });
      decipher.setAAD(associatedData(keyId, context));
      decipher.setAuthTag(tag);
      return Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      throw new CredentialDecryptionError();
    }
  }

  private readActiveKey(): { id: string; key: Buffer } {
    const id = this.config.get<unknown>("TOKEN_ENCRYPTION_ACTIVE_KEY");
    const key = typeof id === "string" ? this.readKeys().get(id) : undefined;
    if (typeof id !== "string" || key === undefined) {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    return { id, key };
  }

  private readKeys(): Map<string, Buffer> {
    const configured = this.config.get<unknown>("TOKEN_ENCRYPTION_KEYS");
    if (typeof configured !== "string" || configured === "") {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    const keys = new Map<string, Buffer>();
    for (const entry of configured.split(",")) {
      const separator = entry.indexOf(":");
      const keyId = entry.slice(0, separator);
      const key = separator > 0 ? decodeKey(entry.slice(separator + 1)) : null;
      if (key === null || !KEY_ID_PATTERN.test(keyId) || keys.has(keyId)) {
        throw new InternalServerErrorException(INTERNAL_ERROR);
      }
      keys.set(keyId, key);
    }
    return keys;
  }
}
