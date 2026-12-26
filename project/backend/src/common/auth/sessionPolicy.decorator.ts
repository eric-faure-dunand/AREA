import { Reflector } from "@nestjs/core";

export const SessionPolicy = Reflector.createDecorator<
  "public" | "revocation" | undefined
>();

export const Public = () => SessionPolicy("public");
export const SessionRevocation = () => SessionPolicy("revocation");
