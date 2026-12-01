<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import BuilderPage from "./builder/BuilderPage.vue";
import RegisterPage from "./RegisterPage.vue";

const PAGES = [
  { hash: "#/", key: "nav.register" },
  { hash: "#/liste", key: "nav.list" },
  { hash: "#/canvas", key: "nav.canvas" },
] as const;

const { t, locale } = useI18n();

// Page courante lue dans l'ancre de l'URL : pas de routeur pour un PoC.
const hash = ref(window.location.hash || "#/");
const update = () => (hash.value = window.location.hash || "#/");
onMounted(() => window.addEventListener("hashchange", update));
onUnmounted(() => window.removeEventListener("hashchange", update));
const builder = computed(() => (hash.value === "#/liste" ? "list" : hash.value === "#/canvas" ? "canvas" : null));

watchEffect(() => {
  document.documentElement.lang = locale.value;
});
</script>

<template>
  <header>
    <p class="brand">AREA · PoC Vue</p>
    <nav :aria-label="t('nav.label')">
      <ul>
        <li v-for="page in PAGES" :key="page.hash">
          <a :href="page.hash" :aria-current="hash === page.hash ? 'page' : undefined">{{ t(page.key) }}</a>
        </li>
      </ul>
    </nav>
    <label>
      {{ t("lang.label") }}
      <select v-model="locale">
        <option value="fr" lang="fr">{{ t("lang.fr") }}</option>
        <option value="en" lang="en">{{ t("lang.en") }}</option>
      </select>
    </label>
  </header>
  <main :class="{ wide: builder }">
    <BuilderPage v-if="builder" :key="builder" :form="builder" />
    <RegisterPage v-else />
  </main>
</template>
