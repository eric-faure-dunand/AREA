/// <reference types="vitest/config" />
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte()],
  // En développement, l'API factice tourne sur le port 4000 (npm run mock-api dans shared/).
  server: {
    proxy: { "/api": "http://localhost:4000", "/about.json": "http://localhost:4000" },
  },
  // Svelte 5 doit être résolu dans sa version navigateur pour les tests sous jsdom.
  resolve: process.env.VITEST ? { conditions: ["browser"] } : undefined,
  test: {
    environment: "jsdom",
  },
});
