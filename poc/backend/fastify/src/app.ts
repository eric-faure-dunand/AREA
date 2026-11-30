import Fastify, { type FastifyInstance } from "fastify";
import { ItemStore } from "./items.js";

/** Schéma de validation du corps de POST /items. */
const createItemBody = {
  type: "object",
  required: ["name"],
  properties: { name: { type: "string", minLength: 1 } },
  additionalProperties: false,
} as const;

/**
 * Construit l'application sans la démarrer,
 * pour pouvoir la tester avec app.inject().
 */
export function buildApp(store = new ItemStore()): FastifyInstance {
  const app = Fastify();

  app.get("/items", async () => store.list());

  app.post<{ Body: { name: string } }>(
    "/items",
    { schema: { body: createItemBody } },
    async (request, reply) => {
      const item = store.create(request.body.name);
      return reply.code(201).send(item);
    },
  );

  return app;
}
