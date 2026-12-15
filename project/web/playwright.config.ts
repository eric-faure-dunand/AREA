import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = 5173;
const MOCK_PORT = 4010;
const isCi = process.env.CI !== undefined;

export default defineConfig({
  testDir: "e2e",
  reporter: [["list"]],
  forbidOnly: isCi,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${String(WEB_PORT)}`,
    locale: "fr-FR",
  },
  webServer: [
    {
      command: "npm run mock",
      port: MOCK_PORT,
      reuseExistingServer: !isCi,
    },
    {
      command: `npx vite --port ${String(WEB_PORT)} --strictPort`,
      port: WEB_PORT,
      reuseExistingServer: !isCi,
    },
  ],
});
