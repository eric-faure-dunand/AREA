import { describe, expect, it } from "vitest";
import {
  isWorkflowDefinition,
  type ReactionNode,
  type WorkflowDefinition,
} from "./workflowDefinition";

const MANY_REACTIONS = 500;

function discordMessage(id: string, text: string): ReactionNode {
  return {
    id,
    type: "reaction",
    component: "discord_send_message",
    params: { text },
  };
}

const CONDITION = {
  id: "node_1",
  type: "condition",
  left: "{{ trigger.media_type }}",
  operator: "equals",
  right: "image",
  onTrue: [discordMessage("node_2", "🔭 {{ trigger.title }}")],
  onFalse: [discordMessage("node_3", "🎬 {{ trigger.url }}")],
} as const;

const MVP_WORKFLOW = {
  version: 1,
  trigger: {
    id: "trigger",
    type: "trigger",
    component: "nasa_apod_published",
    params: {},
  },
  reactions: [],
  condition: { ...CONDITION, onTrue: [...CONDITION.onTrue], onFalse: [] },
} satisfies WorkflowDefinition;

const LONG_WORKFLOW = {
  ...MVP_WORKFLOW,
  reactions: Array.from(Array(MANY_REACTIONS).keys(), (index) =>
    discordMessage(`node_${String(index + 1)}`, "{{ trigger.title }}"),
  ),
  condition: null,
} satisfies WorkflowDefinition;

describe("isWorkflowDefinition on the server format", () => {
  it.each([
    { name: "a condition with an empty branch", value: MVP_WORKFLOW },
    { name: "a long chain without condition", value: LONG_WORKFLOW },
  ])("saves $name exactly as it was loaded", ({ value: workflow }) => {
    const received = JSON.stringify(workflow);

    const loaded: unknown = JSON.parse(received);

    expect(isWorkflowDefinition(loaded)).toBe(true);
    expect(JSON.stringify(loaded)).toBe(received);
  });
});

describe("isWorkflowDefinition on other shapes", () => {
  it.each([
    { name: "a missing definition", value: null },
    { name: "another version", value: { ...MVP_WORKFLOW, version: 2 } },
    {
      name: "the flat list of nodes",
      value: { trigger: MVP_WORKFLOW.trigger, nodes: [CONDITION] },
    },
    {
      name: "a missing condition key",
      value: { ...MVP_WORKFLOW, condition: undefined },
    },
    {
      name: "a condition inside a branch",
      value: {
        ...MVP_WORKFLOW,
        condition: { ...CONDITION, onTrue: [CONDITION] },
      },
    },
    {
      name: "an unknown operator",
      value: {
        ...MVP_WORKFLOW,
        condition: { ...CONDITION, operator: "matches" },
      },
    },
    {
      name: "a parameter that is not text",
      value: {
        ...MVP_WORKFLOW,
        trigger: { ...MVP_WORKFLOW.trigger, params: { minutes: 30 } },
      },
    },
  ])("refuses $name", ({ value }) => {
    expect(isWorkflowDefinition(value)).toBe(false);
  });
});
