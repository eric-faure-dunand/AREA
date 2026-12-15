<script setup lang="ts">
// Ajout d'une réaction à la fin d'une branche, choisie dans le catalogue servi.
import { computed, ref } from "vue";
import { addReaction, type Branch, findComponent, type Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";

const props = defineProps<{ workflow: Workflow; catalogue: Catalogue; branch: Branch }>();
const emit = defineEmits<{ change: [workflow: Workflow] }>();

const BRANCH_NAMES: Record<Branch, string> = { main: "chaîne principale", yes: "si vrai", no: "si faux" };

const reactions = computed(() =>
  props.catalogue.services.flatMap((s) => s.reactions.map((r) => ({ ...r, service: s.name }))),
);
const choice = ref(reactions.value[0]?.id ?? "");
const add = () => emit("change", addReaction(props.workflow, props.branch, findComponent(props.catalogue, choice.value)));
</script>

<template>
  <div class="add-reaction">
    <label>
      REAction à ajouter ({{ BRANCH_NAMES[branch] }})
      <select v-model="choice">
        <option v-for="r in reactions" :key="r.id" :value="r.id">{{ r.service }} · {{ r.name }}</option>
      </select>
    </label>
    <button type="button" @click="add">Ajouter ({{ BRANCH_NAMES[branch] }})</button>
  </div>
</template>
