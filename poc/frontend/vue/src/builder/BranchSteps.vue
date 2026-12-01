<script setup lang="ts">
// Une branche du builder en liste : ses réactions dans l'ordre, puis l'ajout d'une réaction.
import type { Branch, Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";
import AddReaction from "./AddReaction.vue";
import StepEditor from "./StepEditor.vue";

defineProps<{ workflow: Workflow; catalogue: Catalogue; branch: Branch; title: string }>();
const emit = defineEmits<{ change: [workflow: Workflow] }>();
const forward = (w: Workflow) => emit("change", w);
</script>

<template>
  <section :aria-labelledby="`${branch}-title`">
    <h3 :id="`${branch}-title`">{{ title }}</h3>
    <ol class="steps">
      <li v-for="step in workflow[branch]" :key="step.id">
        <StepEditor :workflow="workflow" :catalogue="catalogue" :step="step" @change="forward" />
      </li>
    </ol>
    <AddReaction :workflow="workflow" :catalogue="catalogue" :branch="branch" @change="forward" />
  </section>
</template>
