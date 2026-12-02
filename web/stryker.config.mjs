// Mutation testing for the generated reference pages (CLI + config) in src/lib/docs.ts.
// The line range covers loadCLISchema .. renderConfigReference; update it if those functions move.
/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
const config = {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: { configFile: "vitest.stryker.config.ts" },
  mutate: ["src/lib/docs.ts:1166-1439"],
  inPlace: true,
  coverageAnalysis: "perTest",
  reporters: ["clear-text", "progress"],
  thresholds: { high: 90, low: 80, break: 95 },
};

export default config;
