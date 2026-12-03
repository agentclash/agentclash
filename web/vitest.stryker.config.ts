import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config";

export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: ["src/lib/docs.test.ts", "src/lib/docs.property.test.ts"],
    },
  }),
);
