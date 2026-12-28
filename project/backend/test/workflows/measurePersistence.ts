// Mesures citées dans doc/RNCP/C12.md (preuve 2) : temps d'enregistrement et
// de relecture d'une définition par WorkflowsService, et place occupée en
// base. Ce n'est pas un test : les temps dépendent de la machine. Il faut un
// PostgreSQL 16 joignable par socket Unix, avec le rôle area_test. Depuis
// project/backend :
//   npx tsc -p tsconfig.json
//   AREA_TEST_POSTGRES_SOCKET=<dossier du socket> node dist/test/workflows/measurePersistence.js
import "reflect-metadata";
import { performance } from "node:perf_hooks";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { users, workflows } from "../../db/schema";
import { DatabaseService } from "../../src/database/database.service";
import { SaveWorkflowDto } from "../../src/workflows/dto/saveWorkflow.dto";
import { WorkflowsModule } from "../../src/workflows/workflows.module";
import { WorkflowsService } from "../../src/workflows/workflows.service";
import { createTestDatabase } from "../db/testDatabase";
import { chainWorkflow } from "./workflowExamples";

const REACTION_COUNTS = [6, 50, 500, 5000];
const RUNS = 21;
const MILLISECONDS_DECIMALS = 2;
/** Limite par défaut du corps JSON dans NestJS (body-parser d'Express). */
const HTTP_BODY_LIMIT_BYTES = 100 * 1024;

function median(values: number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 2)];
}

async function timed<T>(operation: () => Promise<T>): Promise<number> {
  const start = performance.now();
  await operation();
  return performance.now() - start;
}

/** Nombre maximal de réactions d'une chaîne dont le corps de création tient dans la limite HTTP. */
function maxReactionsInHttpBody(): number {
  let count = 1;
  while (
    Buffer.byteLength(
      JSON.stringify({
        name: "Workflow",
        definition: chainWorkflow(count + 1),
      }),
    ) <= HTTP_BODY_LIMIT_BYTES
  ) {
    count += 1;
  }
  return count;
}

async function main(): Promise<void> {
  const databaseUrl = await createTestDatabase(
    `workflow_measure_${String(process.pid)}`,
  );
  const moduleRef = await Test.createTestingModule({
    imports: [WorkflowsModule],
  })
    .overrideProvider(ConfigService)
    .useValue(new ConfigService({ DATABASE_URL: databaseUrl }))
    .compile();
  try {
    const { db } = moduleRef.get(DatabaseService);
    const service = moduleRef.get(WorkflowsService);
    await migrate(db, { migrationsFolder: "db/migrations" });
    const [{ id: userId }] = await db
      .insert(users)
      .values({ email: "mesure@example.test", username: "mesure" })
      .returning({ id: users.id });

    const lines = [
      "| Réactions | JSON (octets) | Stocké en JSONB (octets) | Enregistrement, médiane (ms) | Relecture, médiane (ms) |",
      "|---:|---:|---:|---:|---:|",
    ];
    for (const count of REACTION_COUNTS) {
      const definition = chainWorkflow(count);
      const input = Object.assign(new SaveWorkflowDto(), {
        name: "Mesure",
        definition,
      });
      const { id } = await service.create(userId, input);
      await service.get(userId, id);
      const saves: number[] = [];
      const reads: number[] = [];
      for (let run = 0; run < RUNS; run += 1) {
        saves.push(await timed(() => service.create(userId, input)));
        reads.push(await timed(() => service.get(userId, id)));
      }
      const [{ stored }] = await db
        .select({
          stored: sql<number>`pg_column_size(${workflows.definition})`,
        })
        .from(workflows)
        .where(eq(workflows.id, id));
      lines.push(
        `| ${String(count)} | ${String(Buffer.byteLength(JSON.stringify(definition)))} | ${String(stored)} | ${median(saves).toFixed(MILLISECONDS_DECIMALS)} | ${median(reads).toFixed(MILLISECONDS_DECIMALS)} |`,
      );
    }
    lines.push(
      "",
      `Corps HTTP de ${String(HTTP_BODY_LIMIT_BYTES / 1024)} Ko : jusqu'à ${String(maxReactionsInHttpBody())} réactions (chaîne de chainWorkflow).`,
    );
    process.stdout.write(`${lines.join("\n")}\n`);
  } finally {
    await moduleRef.close();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${String(error)}\n`);
  process.exit(1);
});
