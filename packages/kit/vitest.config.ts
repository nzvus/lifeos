/** @lifeos/kit tests: next to the code. */
import { defineConfig } from "vitest/config";
import { localWorkers } from "../../vitest.config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // The root config's limit, for the same reason (no database here: small workers).
    ...(process.env.CI ? {} : { maxWorkers: localWorkers() }),
  },
});
