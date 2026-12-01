<script setup lang="ts">
// Forme « canvas » (W7) : les nœuds sont dessinés et reliés automatiquement.
// Le nœud sélectionné (clic, ou Tab puis Entrée) s'édite dans le panneau latéral.
import { type Edge, type Node, type NodeChange, useVueFlow, VueFlow } from "@vue-flow/core";
import "@vue-flow/core/dist/style.css";
import "@vue-flow/core/dist/theme-default.css";
import { computed, ref } from "vue";
import { allSteps, stepLabel, type Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";
import AddReaction from "./AddReaction.vue";
import ConditionEditor from "./ConditionEditor.vue";
import StepEditor from "./StepEditor.vue";

const props = defineProps<{ workflow: Workflow; catalogue: Catalogue }>();
const emit = defineEmits<{ change: [workflow: Workflow] }>();
const forward = (w: Workflow) => emit("change", w);

const ROW = 90;
const selected = ref<string | null>(null);
// La vue est recadrée à chaque ajout ; sans cela, les nouveaux nœuds sortent du canvas.
// Le zoom minimal par défaut (0,5) ne permet pas d'afficher 25 réactions.
const MIN_ZOOM = 0.2;
const { fitView } = useVueFlow();

/** Place les nœuds : chaîne principale au centre, branche vraie à gauche, fausse à droite. */
const graph = computed(() => {
  const { workflow, catalogue } = props;
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const add = (id: string, label: string, x: number, y: number, from?: string, edgeLabel?: string) => {
    nodes.push({ id, position: { x, y }, label, ariaLabel: label, connectable: false });
    if (from) edges.push({ id: `${from}-${id}`, source: from, target: id, label: edgeLabel });
  };

  add("trigger", `trigger · ${stepLabel(catalogue, workflow.trigger)}`, 220, 0);
  let last = "trigger";
  let y = ROW;
  for (const step of workflow.main) {
    add(step.id, `${step.id} · ${stepLabel(catalogue, step)}`, 220, y, last);
    last = step.id;
    y += ROW;
  }
  if (workflow.condition) {
    const c = workflow.condition;
    add(c.id, `${c.id} · condition ${c.left} ${c.operator} ${c.right}`, 220, y, last);
    for (const [branch, x, label] of [["yes", 0, "vrai"], ["no", 440, "faux"]] as const) {
      let previous = c.id;
      workflow[branch].forEach((step, i) => {
        add(step.id, `${step.id} · ${stepLabel(catalogue, step)}`, x, y + ROW * (i + 1), previous, i === 0 ? label : undefined);
        previous = step.id;
      });
    }
  }
  return { nodes, edges };
});

const step = computed(() => [props.workflow.trigger, ...allSteps(props.workflow)].find((s) => s.id === selected.value));

function onNodesChange(changes: NodeChange[]) {
  const chosen = changes.find((c) => c.type === "select" && c.selected);
  if (chosen && "id" in chosen) selected.value = chosen.id;
}
</script>

<template>
  <div class="canvas-layout">
    <div class="canvas">
      <VueFlow
        :nodes="graph.nodes"
        :edges="graph.edges"
        :nodes-draggable="false"
        :nodes-connectable="false"
        :min-zoom="MIN_ZOOM"
        @nodes-initialized="fitView()"
        @nodes-change="onNodesChange"
      />
    </div>
    <aside class="panel" aria-label="Édition du nœud sélectionné">
      <ConditionEditor
        v-if="selected === workflow.condition?.id"
        :workflow="workflow"
        :catalogue="catalogue"
        @change="forward"
      />
      <StepEditor v-else-if="step" :key="step.id" :workflow="workflow" :catalogue="catalogue" :step="step" @change="forward" />
      <p v-else>Sélectionnez un nœud pour l’éditer.</p>
      <AddReaction :workflow="workflow" :catalogue="catalogue" branch="main" @change="forward" />
      <AddReaction :workflow="workflow" :catalogue="catalogue" branch="yes" @change="forward" />
      <AddReaction :workflow="workflow" :catalogue="catalogue" branch="no" @change="forward" />
    </aside>
  </div>
</template>
