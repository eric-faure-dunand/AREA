import { defineConfig } from "@playwright/test";

/** Ports exposés par docker-compose.yml : un projet Playwright par candidat. */
const candidates = { react: 8081, vue: 8082, svelte: 8083, angular: 8084 };

export default defineConfig({
  testDir: "tests",
  reporter: [["list"]],
  projects: Object.entries(candidates).map(([name, port]) => ({
    name,
    use: { baseURL: `http://localhost:${port}`, browserName: "chromium" as const },
  })),
});
