/** @lifeos/kit tests: next to the code. */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // The root config's cap, for the same reason (the 20 Dec freeze).
    ...(process.env.CI ? {} : { maxWorkers: 6 }),
  },
});
