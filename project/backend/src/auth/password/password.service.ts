import { Injectable } from "@nestjs/common";
import { argon2id, hash, verify } from "argon2";

const ARGON2_MEMORY_COST_KIB = 19_456;
const ARGON2_TIME_COST = 2;
const ARGON2_PARALLELISM = 1;
const ARGON2ID_PREFIX = "$argon2id$";

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    try {
      return await hash(password, {
        type: argon2id,
        memoryCost: ARGON2_MEMORY_COST_KIB,
        timeCost: ARGON2_TIME_COST,
        parallelism: ARGON2_PARALLELISM,
      });
    } catch {
      throw new Error("Password hashing failed");
    }
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    if (!passwordHash.startsWith(ARGON2ID_PREFIX)) {
      throw new Error("Password verification failed");
    }

    try {
      return await verify(passwordHash, password);
    } catch {
      throw new Error("Password verification failed");
    }
  }
}
