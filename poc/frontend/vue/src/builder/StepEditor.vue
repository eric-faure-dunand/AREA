<script setup lang="ts">
// Éditeur d'une réaction (ou du trigger), commun aux deux formes de builder.
import { computed } from "vue";
import {
  findComponent,
  keysBefore,
  moveStep,
  removeStep,
  setParam,
  type Step,
  stepLabel,
  type Workflow,
} from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";
import InsertKey from "./InsertKey.vue";

const props = defineProps<{ workflow: Workflow; catalogue: Catalogue; step: Step }>();
const emit = defineEmits<{ change: [workflow: Workflow] }>();

const component = computed(() => findComponent(props.catalogue, props.step.component));
const keys = computed(() => keysBefore(props.workflow, props.step.id, props.catalogue));

const value = (name: string) => props.step.params[name] ?? "";
const update = (name: string, next: string) => emit("change", setParam(props.workflow, props.step.id, name, next));
</script>

<template>
  <article class="step" :aria-labelledby="`${step.id}-title`">
    <h4 :id="`${step.id}-title`">{{ step.id }} · {{ stepLabel(catalogue, step) }}</h4>
    <div v-for="param in component.params" :key="param.name" class="param">
      <label>
        {{ param.name }} ({{ step.id }})
        <input
          :value="value(param.name)"
          @input="update(param.name, ($event.target as HTMLInputElement).value)"
        />
      </label>
      <InsertKey
        :options="keys"
        :target="`${param.name} (${step.id})`"
        @insert="(ref) => update(param.name, `${value(param.name)} ${ref}`.trim())"
      />
    </div>
    <div v-if="step.id !== 'trigger'" class="step-actions">
      <button type="button" @click="emit('change', moveStep(workflow, step.id, -1))">Monter {{ step.id }}</button>
      <button type="button" @click="emit('change', moveStep(workflow, step.id, 1))">Descendre {{ step.id }}</button>
      <button type="button" @click="emit('change', removeStep(workflow, step.id))">Supprimer {{ step.id }}</button>
    </div>
  </article>
</template>
