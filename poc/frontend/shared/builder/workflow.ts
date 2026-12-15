// Modèle du workflow côté client, commun aux prototypes de builder (W7, W8).
// Aucune dépendance : il est importé tel quel par React et par Vue.
// Les fonctions sont pures : elles renvoient un nouveau workflow sans modifier l'ancien.

export type Branch = "main" | "yes" | "no";

export const OPERATORS = ["equals", "contains", "greater_than", "less_than"] as const;
export type Operator = (typeof OPERATORS)[number];

export interface Step {
  id: string;
  component: string;
  params: Record<string, string>;
}

export interface Condition {
  id: string;
  left: string;
  operator: Operator;
  right: string;
}

/**
 * Trigger, puis chaîne linéaire de réactions, puis au plus une condition
 * dont les deux branches terminent le workflow. Aucun maximum de réactions.
 */
export interface Workflow {
  trigger: Step;
  main: Step[];
  condition: Condition | null;
  yes: Step[];
  no: Step[];
}

export interface CatalogueComponent {
  id: string;
  name: string;
  params: { name: string }[];
  publishes: string[];
}

export interface CatalogueLike {
  services: { name: string; actions: CatalogueComponent[]; reactions: CatalogueComponent[] }[];
}

/** Clé publiée par un nœud antérieur, prête à être insérée dans un paramètre. */
export interface KeyRef {
  ref: string;
  label: string;
}

/** Workflow « Review demandée » de doc/architecture/WORKFLOWS.md (section 6.2). */
export function referenceWorkflow(): Workflow {
  return {
    trigger: { id: "trigger", component: "github_review_requested", params: { repository: "eric-faure-dunand/AREA" } },
    main: [],
    condition: { id: "node_1", left: "{{ trigger.base_branch }}", operator: "equals", right: "prod" },
    yes: [
      {
        id: "node_2",
        component: "discord_send_message",
        params: { text: "Review urgente : {{ trigger.pr_title }} {{ trigger.pr_url }}", image_url: "" },
      },
      {
        id: "node_3",
        component: "google_calendar_create_event",
        params: { title: "Review PR #{{ trigger.pr_number }}", duration_minutes: "30" },
      },
      {
        id: "node_4",
        component: "github_comment_on_issue_or_pr",
        params: {
          repository: "eric-faure-dunand/AREA",
          number: "{{ trigger.pr_number }}",
          text: "Review prévue : {{ node_3.event_url }}",
        },
      },
      {
        id: "node_5",
        component: "google_gmail_send_message",
        params: { to: "moi@example.com", subject: "Review urgente : {{ trigger.pr_title }}", body: "{{ trigger.pr_url }}" },
      },
    ],
    no: [
      {
        id: "node_6",
        component: "discord_send_message",
        params: { text: "Nouvelle review : {{ trigger.pr_title }} {{ trigger.pr_url }}", image_url: "" },
      },
    ],
  };
}

export function findComponent(catalogue: CatalogueLike, id: string) {
  for (const service of catalogue.services) {
    const found = [...service.actions, ...service.reactions].find((c) => c.id === id);
    if (found) return { service: service.name, ...found };
  }
  throw new Error(`composant inconnu : ${id}`);
}

/** Libellé lisible d'un nœud, par exemple « Discord · Envoyer un message ». */
export function stepLabel(catalogue: CatalogueLike, step: Step) {
  const c = findComponent(catalogue, step.component);
  return `${c.service} · ${c.name}`;
}

/** Toutes les réactions, dans l'ordre d'affichage. */
export function allSteps(w: Workflow): Step[] {
  return [...w.main, ...w.yes, ...w.no];
}

function nextId(w: Workflow) {
  const used = [w.condition?.id, ...allSteps(w).map((s) => s.id)]
    .map((id) => Number(id?.replace("node_", "")))
    .filter((n) => !Number.isNaN(n));
  return `node_${Math.max(0, ...used) + 1}`;
}

export function addReaction(w: Workflow, branch: Branch, component: CatalogueComponent): Workflow {
  const step: Step = {
    id: nextId(w),
    component: component.id,
    params: Object.fromEntries(component.params.map((p) => [p.name, ""])),
  };
  return { ...w, [branch]: [...w[branch], step] };
}

export function removeStep(w: Workflow, id: string): Workflow {
  const keep = (steps: Step[]) => steps.filter((s) => s.id !== id);
  return { ...w, main: keep(w.main), yes: keep(w.yes), no: keep(w.no) };
}

/** Déplace une réaction d'une position dans sa branche (delta = -1 ou +1). */
export function moveStep(w: Workflow, id: string, delta: -1 | 1): Workflow {
  const move = (steps: Step[]) => {
    const i = steps.findIndex((s) => s.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= steps.length) return steps;
    const copy = [...steps];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  };
  return { ...w, main: move(w.main), yes: move(w.yes), no: move(w.no) };
}

export function setParam(w: Workflow, id: string, name: string, value: string): Workflow {
  const update = (s: Step) => (s.id === id ? { ...s, params: { ...s.params, [name]: value } } : s);
  return {
    ...w,
    trigger: update(w.trigger),
    main: w.main.map(update),
    yes: w.yes.map(update),
    no: w.no.map(update),
  };
}

export function setCondition(w: Workflow, patch: Partial<Omit<Condition, "id">>): Workflow {
  return w.condition ? { ...w, condition: { ...w.condition, ...patch } } : w;
}

/** Nœuds exécutés avant `id` sur son chemin : seule source de données autorisée. */
function stepsBefore(w: Workflow, id: string): Step[] {
  const path = [w.trigger, ...w.main];
  for (const branch of [w.main, w.yes, w.no]) {
    const i = branch.findIndex((s) => s.id === id);
    if (i < 0) continue;
    const before = branch === w.main ? [] : w.main;
    return [w.trigger, ...before, ...branch.slice(0, i)];
  }
  return path; // la condition voit le trigger et toute la chaîne principale
}

/** Clés que le nœud `id` peut référencer, comme `{{ trigger.pr_title }}`. */
export function keysBefore(w: Workflow, id: string, catalogue: CatalogueLike): KeyRef[] {
  if (id === "trigger") return [];
  return stepsBefore(w, id).flatMap((step) => {
    const c = findComponent(catalogue, step.component);
    return c.publishes.map((key) => ({
      ref: `{{ ${step.id}.${key} }}`,
      label: `${step.id} · ${c.service} · ${c.name} → ${key}`,
    }));
  });
}
