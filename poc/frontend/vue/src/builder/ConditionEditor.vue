<script setup lang="ts">
// Éditeur de la condition : opérateurs d'une liste fermée, aucune expression libre.
import { computed } from "vue";
import { keysBefore, type Operator, OPERATORS, setCondition, type Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";

const props = defineProps<{ workflow: Workflow; catalogue: Catalogue }>();
const emit = defineEmits<{ change: [workflow: Workflow] }>();

const keys = computed(() =>
  props.workflow.condition ? keysBefore(props.workflow, props.workflow.condition.id, props.catalogue) : [],
);
const target = (e: Event) => (e.target as HTMLInputElement).value;
</script>

<template>
  <section v-if="workflow.condition" class="condition" aria-labelledby="condition-title">
    <h3 id="condition-title">{{ workflow.condition.id }} · Condition</h3>
    <label>
      Valeur testée
      <select
        :value="workflow.condition.left"
        @change="emit('change', setCondition(workflow, { left: target($event) }))"
      >
        <option v-for="k in keys" :key="k.ref" :value="k.ref">{{ k.label }}</option>
      </select>
    </label>
    <label>
      Opérateur
      <select
        :value="workflow.condition.operator"
        @change="emit('change', setCondition(workflow, { operator: target($event) as Operator }))"
      >
        <option v-for="op in OPERATORS" :key="op" :value="op">{{ op }}</option>
      </select>
    </label>
    <label>
      Valeur attendue
      <input
        :value="workflow.condition.right"
        @input="emit('change', setCondition(workflow, { right: target($event) }))"
      />
    </label>
  </section>
</template>
