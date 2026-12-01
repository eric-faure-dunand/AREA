<script setup lang="ts">
// Page unique du PoC : inscription (W2, W3) et catalogue des services (W4, W5).
import { onMounted, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import { type Catalogue, loadCatalogue, register, type RegisterError } from "./api";

type Component = Catalogue["services"][number]["actions"][number];

const { t, locale } = useI18n();
const catalogue = ref<Catalogue | null>(null);
const catalogueFailed = ref(false);
const result = ref<RegisterError | "OK" | null>(null);
const email = ref("");
const password = ref("");

onMounted(async () => {
  try {
    catalogue.value = await loadCatalogue();
  } catch {
    catalogueFailed.value = true;
  }
});

watchEffect(() => {
  document.documentElement.lang = locale.value;
});

async function onSubmit() {
  result.value = (await register(email.value, password.value)) ?? "OK";
}

const names = (components: Component[]) =>
  components.map((c) => c.name).join(", ") || t("services.none");
</script>

<template>
  <header>
    <p class="brand">AREA · PoC Vue</p>
    <label>
      {{ t("lang.label") }}
      <select v-model="locale">
        <option value="fr" lang="fr">{{ t("lang.fr") }}</option>
        <option value="en" lang="en">{{ t("lang.en") }}</option>
      </select>
    </label>
  </header>
  <main>
    <h1>{{ t("register.title") }}</h1>
    <form @submit.prevent="onSubmit">
      <label>
        {{ t("register.email") }}
        <input v-model="email" name="email" type="email" autocomplete="email" required />
      </label>
      <label>
        {{ t("register.password") }}
        <input
          v-model="password"
          name="password"
          type="password"
          autocomplete="new-password"
          minlength="8"
          required
        />
      </label>
      <button type="submit">{{ t("register.submit") }}</button>
    </form>
    <p v-if="result === 'OK'" role="status" class="message-ok">{{ t("register.success") }}</p>
    <p v-else-if="result" role="alert" class="message-error">{{ t(`register.errors.${result}`) }}</p>

    <section aria-labelledby="services-title">
      <h2 id="services-title">{{ t("services.title") }}</h2>
      <p v-if="catalogueFailed" role="alert" class="message-error">{{ t("services.error") }}</p>
      <p v-else-if="!catalogue">{{ t("services.loading") }}</p>
      <ul v-else class="services">
        <li v-for="service in catalogue.services" :key="service.id">
          <h3>{{ service.name }}</h3>
          <!-- Texte venant du serveur : interpolé, jamais interprété comme du HTML (W5). -->
          <p>{{ service.description }}</p>
          <dl>
            <dt>{{ t("services.actions") }}</dt>
            <dd>{{ names(service.actions) }}</dd>
            <dt>{{ t("services.reactions") }}</dt>
            <dd>{{ names(service.reactions) }}</dd>
          </dl>
        </li>
      </ul>
    </section>
  </main>
</template>
