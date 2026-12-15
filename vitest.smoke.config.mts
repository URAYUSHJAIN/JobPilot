import { defineConfig } from "vitest/config";
import path from "node:path";

// Real network. Run manually: npm run test:smoke
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: { include: ["tests/smoke/**/*.smoke.ts"], environment: "node", testTimeout: 120_000 },
});
