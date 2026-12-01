<script setup lang="ts">
// Prototypes du builder (W7, W8), en français seulement : même workflow, même modèle.
import { defineAsyncComponent, onMounted, ref } from "vue";
import { referenceWorkflow, type Workflow } from "../../../shared/builder/workflow";
import { type Catalogue, loadCatalogue } from "../api";
import ListBuilder from "./ListBuilder.vue";

// La bibliothèque de graphes n'est chargée que sur la page canvas.
const CanvasBuilder = defineAsyncComponent(() => import("./CanvasBuilder.vue"));

defineProps<{ form: "list" | "canvas" }>();
const catalogue = ref<Catalogue | null>(null);
const workflow = ref<Workflow>(referenceWorkflow());

onMounted(async () => {
  catalogue.value = await loadCatalogue();
});
</script>

<template>
  <div lang="fr">
    <h1>{{ form === "list" ? "Builder : liste d’étapes" : "Builder : canvas" }}</h1>
    <p v-if="!catalogue">Chargement du catalogue…</p>
    <ListBuilder v-else-if="form === 'list'" :workflow="workflow" :catalogue="catalogue" @change="workflow = $event" />
    <CanvasBuilder v-else :workflow="workflow" :catalogue="catalogue" @change="workflow = $event" />
    <details>
      <summary>Définition enregistrée</summary>
      <pre data-testid="definition">{{ JSON.stringify(workflow, null, 2) }}</pre>
    </details>
  </div>
</template>
