/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // En développement, l'API factice tourne sur le port 4000 (npm run mock-api dans shared/).
  server: {
    proxy: { "/api": "http://localhost:4000", "/about.json": "http://localhost:4000" },
  },
  test: {
    environment: "jsdom",
  },
});
