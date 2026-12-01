<script lang="ts">
  // Page unique du PoC : inscription (W2, W3) et catalogue des services (W4, W5).
  import { onMount } from "svelte";
  import { _, locale } from "svelte-i18n";
  import { type Catalogue, loadCatalogue, register, type RegisterError } from "./api";

  type Component = Catalogue["services"][number]["actions"][number];

  let catalogue = $state<Catalogue | null>(null);
  let catalogueFailed = $state(false);
  let result = $state<RegisterError | "OK" | null>(null);
  let email = $state("");
  let password = $state("");

  onMount(async () => {
    try {
      catalogue = await loadCatalogue();
    } catch {
      catalogueFailed = true;
    }
  });

  $effect(() => {
    document.documentElement.lang = $locale ?? "fr";
  });

  async function onSubmit(event: SubmitEvent) {
    event.preventDefault();
    result = (await register(email, password)) ?? "OK";
  }

  const names = (components: Component[]) =>
    components.map((c) => c.name).join(", ") || $_("services.none");
</script>

<header>
  <p class="brand">AREA · PoC Svelte</p>
  <label>
    {$_("lang.label")}
    <select bind:value={$locale}>
      <option value="fr" lang="fr">{$_("lang.fr")}</option>
      <option value="en" lang="en">{$_("lang.en")}</option>
    </select>
  </label>
</header>
<main>
  <h1>{$_("register.title")}</h1>
  <form onsubmit={onSubmit}>
    <label>
      {$_("register.email")}
      <input bind:value={email} name="email" type="email" autocomplete="email" required />
    </label>
    <label>
      {$_("register.password")}
      <input
        bind:value={password}
        name="password"
        type="password"
        autocomplete="new-password"
        minlength="8"
        required
      />
    </label>
    <button type="submit">{$_("register.submit")}</button>
  </form>
  {#if result === "OK"}
    <p role="status" class="message-ok">{$_("register.success")}</p>
  {:else if result}
    <p role="alert" class="message-error">{$_(`register.errors.${result}`)}</p>
  {/if}

  <section aria-labelledby="services-title">
    <h2 id="services-title">{$_("services.title")}</h2>
    {#if catalogueFailed}
      <p role="alert" class="message-error">{$_("services.error")}</p>
    {:else if !catalogue}
      <p>{$_("services.loading")}</p>
    {:else}
      <ul class="services">
        {#each catalogue.services as service (service.id)}
          <li>
            <h3>{service.name}</h3>
            <!-- Texte venant du serveur : interpolé, jamais interprété comme du HTML (W5). -->
            <p>{service.description}</p>
            <dl>
              <dt>{$_("services.actions")}</dt>
              <dd>{names(service.actions)}</dd>
              <dt>{$_("services.reactions")}</dt>
              <dd>{names(service.reactions)}</dd>
            </dl>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</main>
