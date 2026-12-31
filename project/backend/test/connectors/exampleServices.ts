// Déclarations de test des composants GitHub et Google utilisés par les
// workflows d'exemple (workflowExamples.ts), qui ne sont pas encore livrés.
// Seuls l'identifiant et le genre comptent pour la validation : paramètres et
// clés publiées restent vides.
import {
  ComponentDeclaration,
  ServiceDeclaration,
} from "../../src/connectors/connectorContract";
import { ConnectorRegistry } from "../../src/connectors/connectorRegistry";
import { DECLARED_SERVICES } from "../../src/connectors/declaredServices";

export function component(id: string): ComponentDeclaration {
  return {
    id,
    name: { fr: id, en: id },
    description: { fr: id, en: id },
    params: [],
    publishes: [],
  };
}

export const EXAMPLE_SERVICES: readonly ServiceDeclaration[] = [
  {
    id: "github",
    name: { fr: "GitHub", en: "GitHub" },
    description: { fr: "GitHub", en: "GitHub" },
    actions: [
      component("github_issue_opened"),
      component("github_review_requested"),
    ],
    reactions: [component("github_comment_on_issue_or_pr")],
  },
  {
    id: "google",
    name: { fr: "Google", en: "Google" },
    description: { fr: "Google", en: "Google" },
    actions: [],
    reactions: [
      component("google_calendar_create_event"),
      component("google_gmail_send_message"),
    ],
  },
];

/** Registre des services livrés et des services d'exemple. */
export function exampleRegistry(): ConnectorRegistry {
  return new ConnectorRegistry([...DECLARED_SERVICES, ...EXAMPLE_SERVICES]);
}
