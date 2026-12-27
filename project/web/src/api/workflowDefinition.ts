import { isRecord } from "./apiResult";

export const WORKFLOW_DEFINITION_VERSION = 1;
export const TRIGGER_NODE_ID = "trigger";
export const CONDITION_OPERATORS = [
  "equals",
  "contains",
  "greater_than",
  "less_than",
] as const;

export type ConditionOperator = (typeof CONDITION_OPERATORS)[number];
export type NodeParams = Record<string, string>;

export interface TriggerNode {
  id: typeof TRIGGER_NODE_ID;
  type: "trigger";
  component: string;
  params: NodeParams;
}

export interface ReactionNode {
  id: string;
  type: "reaction";
  component: string;
  params: NodeParams;
}

export interface ConditionNode {
  id: string;
  type: "condition";
  left: string;
  operator: ConditionOperator;
  right: string;
  onTrue: ReactionNode[];
  onFalse: ReactionNode[];
}

export interface WorkflowDefinition {
  version: typeof WORKFLOW_DEFINITION_VERSION;
  trigger: TriggerNode;
  reactions: ReactionNode[];
  condition: ConditionNode | null;
}

function isNodeParams(value: unknown): value is NodeParams {
  return (
    isRecord(value) &&
    !Array.isArray(value) &&
    Object.values(value).every((param) => typeof param === "string")
  );
}

function isTriggerNode(value: unknown): value is TriggerNode {
  return (
    isRecord(value) &&
    value.id === TRIGGER_NODE_ID &&
    value.type === "trigger" &&
    typeof value.component === "string" &&
    isNodeParams(value.params)
  );
}

function isReactionNode(value: unknown): value is ReactionNode {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.type === "reaction" &&
    typeof value.component === "string" &&
    isNodeParams(value.params)
  );
}

function isReactionChain(value: unknown): value is ReactionNode[] {
  return Array.isArray(value) && value.every(isReactionNode);
}

function isConditionOperator(value: unknown): value is ConditionOperator {
  return CONDITION_OPERATORS.some((operator) => operator === value);
}

function isConditionNode(value: unknown): value is ConditionNode {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.type === "condition" &&
    typeof value.left === "string" &&
    isConditionOperator(value.operator) &&
    typeof value.right === "string" &&
    isReactionChain(value.onTrue) &&
    isReactionChain(value.onFalse)
  );
}

export function isWorkflowDefinition(
  value: unknown,
): value is WorkflowDefinition {
  return (
    isRecord(value) &&
    value.version === WORKFLOW_DEFINITION_VERSION &&
    isTriggerNode(value.trigger) &&
    isReactionChain(value.reactions) &&
    (value.condition === null || isConditionNode(value.condition))
  );
}
