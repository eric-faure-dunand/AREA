// Modèle d'une définition de workflow, indépendant du framework.
//
// La forme est imbriquée : un trigger, une chaîne de réactions, puis au plus
// une condition dont les deux branches sont des chaînes de réactions. Les
// contraintes structurelles du sujet découlent de cette forme : un seul
// trigger, en premier ; au plus une condition, à deux successeurs, jamais
// imbriquée ; des branches qui terminent le workflow sans fusionner ; aucun
// cycle. Les chaînes sont des tableaux : le modèle ne fixe aucun maximum de
// réactions. Justification complète : doc/RNCP/C12.md.

/** Version du format ; elle change si la forme change (migration à la lecture). */
export const WORKFLOW_DEFINITION_VERSION = 1;

/** Identifiant du trigger : les références s'écrivent `{{ trigger.clé }}`. */
export const TRIGGER_NODE_ID = "trigger";

/** Forme des identifiants des autres nœuds, référencés par `{{ node_N.clé }}`. */
export const NODE_ID_PATTERN = /^node_[1-9][0-9]*$/;

/** Opérateurs de condition : liste fermée, aucune expression libre. */
export const CONDITION_OPERATORS = [
  "equals",
  "contains",
  "greater_than",
  "less_than",
] as const;

export type ConditionOperator = (typeof CONDITION_OPERATORS)[number];

/**
 * Paramètres d'un nœud : chaque valeur est du texte, qui peut contenir des
 * références `{{ nœud.clé }}`. Le connecteur convertit la valeur à l'exécution.
 */
export type NodeParams = Record<string, string>;

/** Le nœud de départ : l'Action qui déclenche le workflow. */
export interface TriggerNode {
  id: typeof TRIGGER_NODE_ID;
  type: "trigger";
  /** Identifiant de l'Action dans le catalogue, par exemple `nasa_apod_published`. */
  component: string;
  params: NodeParams;
}

/** Une REAction exécutée par le serveur. */
export interface ReactionNode {
  id: string;
  type: "reaction";
  /** Identifiant de la REAction dans le catalogue, par exemple `discord_send_message`. */
  component: string;
  params: NodeParams;
}

/**
 * La condition et ses deux successeurs. Une branche est une chaîne de
 * réactions, éventuellement vide ; elle ne peut pas contenir de condition.
 */
export interface ConditionNode {
  id: string;
  type: "condition";
  left: string;
  operator: ConditionOperator;
  right: string;
  onTrue: ReactionNode[];
  onFalse: ReactionNode[];
}

export type WorkflowNode = TriggerNode | ReactionNode | ConditionNode;

/** Définition complète d'un workflow, telle qu'elle est enregistrée. */
export interface WorkflowDefinition {
  version: typeof WORKFLOW_DEFINITION_VERSION;
  trigger: TriggerNode;
  /** Réactions exécutées avant la condition, ou toutes s'il n'y en a pas. */
  reactions: ReactionNode[];
  /** `null` : pas de condition, le workflow s'arrête après `reactions`. */
  condition: ConditionNode | null;
}
