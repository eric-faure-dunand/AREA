<script setup lang="ts">
// Liste déroulante + bouton : une flèche du clavier ne doit pas insérer la donnée.
import { ref } from "vue";
import type { KeyRef } from "../../../shared/builder/workflow";

const props = defineProps<{ options: KeyRef[]; target: string }>();
const emit = defineEmits<{ insert: [ref: string] }>();
const choice = ref(props.options[0]?.ref ?? "");
</script>

<template>
  <div v-if="options.length > 0" class="insert">
    <label>
      Donnée à insérer dans {{ target }}
      <select v-model="choice">
        <option v-for="o in options" :key="o.ref" :value="o.ref">{{ o.label }}</option>
      </select>
    </label>
    <button type="button" @click="emit('insert', choice)">Insérer dans {{ target }}</button>
  </div>
</template>
