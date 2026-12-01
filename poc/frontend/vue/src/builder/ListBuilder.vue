<script setup lang="ts">
// Forme « liste d'étapes » (W8) : le workflow se lit de haut en bas, la condition ouvre deux colonnes.
import type { Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";
import BranchSteps from "./BranchSteps.vue";
import ConditionEditor from "./ConditionEditor.vue";
import StepEditor from "./StepEditor.vue";

defineProps<{ workflow: Workflow; catalogue: Catalogue }>();
const emit = defineEmits<{ change: [workflow: Workflow] }>();
const forward = (w: Workflow) => emit("change", w);
</script>

<template>
  <div class="steps">
    <section aria-labelledby="trigger-title">
      <h2 id="trigger-title">Déclencheur</h2>
      <StepEditor :workflow="workflow" :catalogue="catalogue" :step="workflow.trigger" @change="forward" />
    </section>
    <BranchSteps :workflow="workflow" :catalogue="catalogue" branch="main" title="Réactions avant la condition" @change="forward" />
    <ConditionEditor :workflow="workflow" :catalogue="catalogue" @change="forward" />
    <div class="branches">
      <BranchSteps :workflow="workflow" :catalogue="catalogue" branch="yes" title="Si la condition est vraie" @change="forward" />
      <BranchSteps :workflow="workflow" :catalogue="catalogue" branch="no" title="Si la condition est fausse" @change="forward" />
    </div>
  </div>
</template>
