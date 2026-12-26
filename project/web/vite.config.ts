import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const MOCK_API_URL = "http://localhost:4010";
const apiUpstream = process.env.API_UPSTREAM ?? MOCK_API_URL;

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": apiUpstream, "/about.json": apiUpstream },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/testSetup.ts"],
    include: ["src/**/*.spec.{ts,tsx}"],
  },
});
