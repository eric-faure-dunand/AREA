// Mesures citées dans doc/RNCP/C12.md : taille du JSON et temps de
// validation à la frontière (ValidationPipe) selon le nombre de réactions,
// comparés au format « graphe de nœuds » abandonné. Ce n'est pas un test :
// les temps dépendent de la machine. Depuis project/backend :
//   npx tsc -p tsconfig.json && node dist/test/workflows/measureValidation.js
import { performance } from "node:perf_hooks";
import { ValidationPipe } from "@nestjs/common";
import { WorkflowDefinitionDto } from "../../src/workflows/dto/workflowDefinition.dto";
import {
  ReactionNode,
  WorkflowDefinition,
} from "../../src/workflows/workflowDefinition";
import { chainWorkflow } from "./workflowExamples";

const REACTION_COUNTS = [6, 50, 500, 5000];
const RUNS = 21;
const MILLISECONDS_DECIMALS = 2;

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const metadata = { type: "body", metatype: WorkflowDefinitionDto } as const;

/** Chaîne de réactions reliées par `next`, comme dans l'ancien format. */
function linkChain(chain: ReactionNode[]): object[] {
  return chain.map((node, index) => ({
    ...node,
    next: chain.at(index + 1)?.id ?? null,
  }));
}

/** Même workflow au format « graphe de nœuds » (ancien WEB_API_NEEDS §6.1). */
function toGraphFormat(definition: WorkflowDefinition): object {
  const { trigger, reactions, condition } = definition;
  const firstAfterTrigger = reactions.at(0)?.id ?? condition?.id ?? null;
  const nodes: object[] = [
    { ...trigger, next: firstAfterTrigger },
    ...linkChain(reactions),
  ];
  if (condition !== null) {
    const { onTrue, onFalse, ...test } = condition;
    nodes.push(
      {
        ...test,
        onTrue: onTrue[0]?.id ?? null,
        onFalse: onFalse[0]?.id ?? null,
      },
      ...linkChain(onTrue),
      ...linkChain(onFalse),
    );
  }
  return { version: definition.version, nodes };
}

/** Médiane des temps de validation d'un JSON reçu, en millisecondes. */
async function medianValidationMs(json: string): Promise<number> {
  await pipe.transform(JSON.parse(json), metadata);
  const durations: number[] = [];
  for (let run = 0; run < RUNS; run += 1) {
    const received: unknown = JSON.parse(json);
    const start = performance.now();
    await pipe.transform(received, metadata);
    durations.push(performance.now() - start);
  }
  durations.sort((first, second) => first - second);
  return durations[Math.floor(RUNS / 2)];
}

async function main(): Promise<void> {
  const lines = [
    "| Réactions | JSON imbriqué (octets) | JSON en graphe (octets) | Validation, médiane (ms) | Par réaction (µs) |",
    "|---:|---:|---:|---:|---:|",
  ];
  for (const count of REACTION_COUNTS) {
    const definition = chainWorkflow(count);
    const nested = JSON.stringify(definition);
    const graph = JSON.stringify(toGraphFormat(definition));
    const milliseconds = await medianValidationMs(nested);
    const microsecondsPerReaction = (milliseconds * 1000) / count;
    lines.push(
      `| ${String(count)} | ${String(Buffer.byteLength(nested))} | ${String(Buffer.byteLength(graph))} | ${milliseconds.toFixed(MILLISECONDS_DECIMALS)} | ${microsecondsPerReaction.toFixed(1)} |`,
    );
  }
  process.stdout.write(`${lines.join("\n")}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${String(error)}\n`);
  process.exit(1);
});
