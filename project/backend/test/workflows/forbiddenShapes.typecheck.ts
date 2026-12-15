// Vérifications à la compilation : chaque forme interdite par le sujet doit
// être une erreur de type. Si le modèle venait à en accepter une, la
// directive @ts-expect-error qui la précède deviendrait inutile, tsc
// échouerait et `npm test` aussi. Ce fichier est compilé, jamais exécuté.
import {
  ConditionNode,
  ReactionNode,
  WorkflowDefinition,
} from "../../src/workflows/workflowDefinition";

export function forbiddenShapes(
  definition: WorkflowDefinition,
  condition: ConditionNode,
  reaction: ReactionNode,
): WorkflowDefinition[] {
  return [
    // @ts-expect-error : un workflow n'a qu'un trigger.
    { ...definition, triggers: [definition.trigger, definition.trigger] },
    // @ts-expect-error : le premier nœud est forcément un trigger.
    { ...definition, trigger: reaction },
    // @ts-expect-error : le trigger s'appelle « trigger » ({{ trigger.clé }}).
    { ...definition, trigger: { ...definition.trigger, id: "node_1" } },
    // @ts-expect-error : un workflow a au plus une condition.
    { ...definition, conditions: [condition, condition] },
    // @ts-expect-error : une branche ne contient que des réactions (pas d'imbrication).
    { ...definition, condition: { ...condition, onTrue: [condition] } },
    // @ts-expect-error : une condition a toujours deux successeurs.
    { ...definition, condition: { ...condition, onFalse: undefined } },
    // @ts-expect-error : les opérateurs forment une liste fermée.
    { ...definition, condition: { ...condition, operator: "matches" } },
    // @ts-expect-error : aucun lien libre entre nœuds, donc ni cycle ni fusion.
    { ...definition, reactions: [{ ...reaction, next: "trigger" }] },
    // @ts-expect-error : les valeurs des paramètres sont du texte.
    { ...definition, reactions: [{ ...reaction, params: { minutes: 30 } }] },
    // @ts-expect-error : seule la version 1 du format existe.
    { ...definition, version: 2 },
  ];
}
