// Règles appliquées au contenu d'une définition dont la forme est déjà
// correcte (ME3), à l'enregistrement comme à la validation à blanc.
//
// Avant elles, la forme imbriquée du modèle et les DTO refusent en 400 un
// trigger absent ou en double, une seconde condition, une condition imbriquée
// ou incomplète, des branches qui fusionnent et les cycles : ces cas ne
// peuvent pas s'écrire (WEB_API_NEEDS.md §6.3). Restent les règles qui
// dépendent du contenu. Ce module ne dépend d'aucun framework : il se teste
// seul, avec un catalogue simulé, et chaque nouvelle règle s'ajoute à
// WORKFLOW_CHECKS.
import {
  ConditionNode,
  ReactionNode,
  TriggerNode,
  WorkflowDefinition,
} from "./workflowDefinition";

/** Code de la règle enfreinte, renvoyé tel quel dans `details[].rule`. */
export type WorkflowRule =
  | "NO_REACTION"
  | "DUPLICATE_NODE_ID"
  | "UNKNOWN_COMPONENT"
  | "WRONG_COMPONENT_KIND";

/** Ce que la validation lit du registre des connecteurs (CX-1). */
export interface ComponentCatalog {
  findComponent(
    componentId: string,
  ): { kind: "action" | "reaction" } | undefined;
}

/** Un problème de la définition ; `nodeId` est absent s'il concerne tout le workflow. */
export interface WorkflowViolation {
  nodeId?: string;
  rule: WorkflowRule;
}

type WorkflowCheck = (
  definition: WorkflowDefinition,
  catalog: ComponentCatalog,
) => WorkflowViolation[];

/** Nœuds qui suivent le trigger, dans l'ordre de la définition. */
function nodesAfterTrigger(
  definition: WorkflowDefinition,
): (ReactionNode | ConditionNode)[] {
  const { reactions, condition } = definition;
  if (condition === null) {
    return reactions;
  }
  return [...reactions, condition, ...condition.onTrue, ...condition.onFalse];
}

/** Au moins une réaction dans tout le workflow ; une branche vide reste valide. */
function checkHasReaction(definition: WorkflowDefinition): WorkflowViolation[] {
  const hasReaction = nodesAfterTrigger(definition).some(
    (node) => node.type === "reaction",
  );
  return hasReaction ? [] : [{ rule: "NO_REACTION" }];
}

/**
 * Une référence `{{ nœud.clé }}` désigne un nœud par son identifiant : il doit
 * être unique. Celui du trigger est fixe et ne peut pas suivre `node_N`. Un
 * identifiant répété est signalé une fois, même s'il apparaît trois fois.
 */
function checkUniqueNodeIds(
  definition: WorkflowDefinition,
): WorkflowViolation[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const { id } of nodesAfterTrigger(definition)) {
    if (seen.has(id)) {
      repeated.add(id);
    }
    seen.add(id);
  }
  return [...repeated].map((nodeId) => ({
    nodeId,
    rule: "DUPLICATE_NODE_ID",
  }));
}

/**
 * Le trigger utilise une Action déclarée, chaque réaction une REAction
 * déclarée : un composant absent du registre ne pourrait pas s'exécuter.
 */
function checkComponents(
  definition: WorkflowDefinition,
  catalog: ComponentCatalog,
): WorkflowViolation[] {
  const reactions = nodesAfterTrigger(definition).filter(
    (node) => node.type === "reaction",
  );
  const expected: [TriggerNode | ReactionNode, "action" | "reaction"][] = [
    [definition.trigger, "action"],
    ...reactions.map((node): [ReactionNode, "reaction"] => [node, "reaction"]),
  ];
  return expected.flatMap(([node, kind]): WorkflowViolation[] => {
    const component = catalog.findComponent(node.component);
    if (component === undefined) {
      return [{ nodeId: node.id, rule: "UNKNOWN_COMPONENT" }];
    }
    return component.kind === kind
      ? []
      : [{ nodeId: node.id, rule: "WRONG_COMPONENT_KIND" }];
  });
}

const WORKFLOW_CHECKS: readonly WorkflowCheck[] = [
  checkHasReaction,
  checkUniqueNodeIds,
  checkComponents,
];

/**
 * Renvoie tous les problèmes à la fois, dans l'ordre des règles
 * (WEB_API_NEEDS.md §2) ; une liste vide signifie que la définition est valide.
 */
export function validateWorkflowDefinition(
  definition: WorkflowDefinition,
  catalog: ComponentCatalog,
): WorkflowViolation[] {
  return WORKFLOW_CHECKS.flatMap((check) => check(definition, catalog));
}
