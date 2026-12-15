import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const MOCK_API_URL = "http://localhost:4010";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": MOCK_API_URL, "/about.json": MOCK_API_URL },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/testSetup.ts"],
    include: ["src/**/*.spec.{ts,tsx}"],
  },
});
