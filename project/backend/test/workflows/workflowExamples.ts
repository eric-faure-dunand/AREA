// Définitions de référence pour les tests. Elles sont typées par le modèle :
// si l'une d'elles ne le respectait plus, `npm test` échouerait à la
// compilation. Les noms des paramètres sont provisoires (ACTIONS_REACTIONS.md).
import {
  ReactionNode,
  WorkflowDefinition,
} from "../../src/workflows/workflowDefinition";

/** Réaction Discord simple, utilisée pour construire des chaînes. */
function discordMessage(id: string, text: string): ReactionNode {
  return {
    id,
    type: "reaction",
    component: "discord_send_message",
    params: { text },
  };
}

/** MVP « Photo de l'espace du jour » (WORKFLOWS.md §6.1). */
export function mvpWorkflow(): WorkflowDefinition {
  return {
    version: 1,
    trigger: {
      id: "trigger",
      type: "trigger",
      component: "nasa_apod_published",
      params: {},
    },
    reactions: [],
    condition: {
      id: "node_1",
      type: "condition",
      left: "{{ trigger.media_type }}",
      operator: "equals",
      right: "image",
      onTrue: [
        {
          id: "node_2",
          type: "reaction",
          component: "discord_send_message",
          params: {
            text: "🔭 {{ trigger.title }}",
            image_url: "{{ trigger.url }}",
          },
        },
      ],
      onFalse: [
        discordMessage(
          "node_3",
          "🎬 Aujourd'hui c'est une vidéo : {{ trigger.title }} {{ trigger.url }}",
        ),
      ],
    },
  };
}

/** Final « Review demandée » : 4 réactions dans la branche « oui » (§6.2). */
export function finalWorkflow(): WorkflowDefinition {
  return {
    version: 1,
    trigger: {
      id: "trigger",
      type: "trigger",
      component: "github_review_requested",
      params: { repository: "eric-faure-dunand/AREA" },
    },
    reactions: [],
    condition: {
      id: "node_1",
      type: "condition",
      left: "{{ trigger.base_branch }}",
      operator: "equals",
      right: "prod",
      onTrue: [
        discordMessage(
          "node_2",
          "🚨 Review urgente : {{ trigger.pr_title }} par {{ trigger.author }} {{ trigger.pr_url }}",
        ),
        {
          id: "node_3",
          type: "reaction",
          component: "google_calendar_create_event",
          params: {
            title: "Review PR #{{ trigger.pr_number }}",
            duration_minutes: "30",
          },
        },
        {
          id: "node_4",
          type: "reaction",
          component: "github_comment_on_issue_or_pr",
          params: {
            repository: "eric-faure-dunand/AREA",
            number: "{{ trigger.pr_number }}",
            text: "Review prévue aujourd'hui : {{ node_3.event_url }}",
          },
        },
        {
          id: "node_5",
          type: "reaction",
          component: "google_gmail_send_message",
          params: {
            to: "me",
            subject: "Review urgente : {{ trigger.pr_title }}",
            body: "{{ trigger.pr_url }} {{ node_3.event_url }}",
          },
        },
      ],
      onFalse: [
        discordMessage(
          "node_6",
          "Nouvelle review : {{ trigger.pr_title }} {{ trigger.pr_url }}",
        ),
      ],
    },
  };
}

/** Plus petit workflow possible : une AREA (1 Action → 1 REAction), sans condition. */
export function areaWorkflow(): WorkflowDefinition {
  return {
    version: 1,
    trigger: {
      id: "trigger",
      type: "trigger",
      component: "github_issue_opened",
      params: { repository: "eric-faure-dunand/AREA" },
    },
    reactions: [
      discordMessage("node_1", "Nouvelle issue : {{ trigger.issue_url }}"),
    ],
    condition: null,
  };
}

/** Chaîne linéaire de `reactionCount` réactions, sans condition. */
export function chainWorkflow(reactionCount: number): WorkflowDefinition {
  const reactions = Array.from({ length: reactionCount }, (unused, index) =>
    discordMessage(
      `node_${String(index + 1)}`,
      `Étape ${String(index + 1)} : {{ trigger.title }}`,
    ),
  );
  return {
    version: 1,
    trigger: {
      id: "trigger",
      type: "trigger",
      component: "nasa_apod_published",
      params: {},
    },
    reactions,
    condition: null,
  };
}
