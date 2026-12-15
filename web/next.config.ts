import type { NextConfig } from "next";
import path from "node:path";

// PostHog reverse-proxy upstreams. Default to PostHog US Cloud; override via
// env if the project lives in the EU region.
const POSTHOG_INGEST = process.env.POSTHOG_CLOUD_HOST ?? "https://us.i.posthog.com";
const POSTHOG_ASSETS = process.env.POSTHOG_ASSETS_HOST ?? "https://us-assets.i.posthog.com";

const ANALYTICS_REQUIRED = ["1", "true", "yes", "on"].includes(
  (process.env.ANALYTICS_REQUIRED ?? "").trim().toLowerCase(),
);
if (ANALYTICS_REQUIRED && !process.env.NEXT_PUBLIC_POSTHOG_KEY) {
  throw new Error(
    "ANALYTICS_REQUIRED is enabled but NEXT_PUBLIC_POSTHOG_KEY is not set",
  );
}

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(process.cwd(), ".."),
  outputFileTracingIncludes: {
    "/*": [
      "../docs/api-server/openapi.yaml",
      "../cli/cmd/testdata/schema_snapshot.json",
      "../cli/CHANGELOG.md",
      "../try-cli/demos/*.trycli.yml",
    ],
  },
  // Force blocking metadata for every user agent (including Googlebot).
  // Without this, Next 15 streams <title>/OG tags into <body> on dynamic
  // pages (homepage, enterprise, blog). Crawlers that race the stream then
  // fall back to the first SVG <title> in the body (e.g. lobehub "OpenAI"),
  // which is why site:agentclash.dev was effectively unindexed.
  htmlLimitedBots: /.*/,
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "try\\.agentclash\\.dev" }],
        destination: "https://www.agentclash.dev/tryouts",
        permanent: true,
      },
      { source: "/alternatives", destination: "/compare", statusCode: 301 },
      ...["braintrust", "langsmith", "promptfoo", "langfuse", "arize-phoenix", "openai-evals", "deepeval", "galileo", "patronus-ai", "ragas", "maxim-ai", "mlflow", "inspect-ai", "harbor", "confident-ai"].map((slug) => ({
        source: `/vs/${slug}`,
        destination: `/compare/agentclash-vs-${slug}`,
        statusCode: 301 as const,
      })),
      {
        source: "/try",
        destination: "/tryouts",
        permanent: true,
      },
      {
        source: "/try/:path*",
        destination: "/tryouts",
        permanent: true,
      },
      {
        source: "/v2",
        destination: "/",
        permanent: true,
      },
      {
        source: "/v2/:path*",
        destination: "/",
        permanent: true,
      },
      {
        // Orphan draft landing; keep crawl budget on the real homepage.
        source: "/landing-2",
        destination: "/",
        permanent: true,
      },
    ];
  },
  // Reverse-proxy PostHog under a first-party /ingest path so ad-blockers and
  // browser tracking-protection don't silently drop client analytics.
  // posthog-js is initialised with api_host: "/ingest" to match
  // (see web/src/lib/analytics/posthog-client.ts and docs/analytics.md).
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: `${POSTHOG_ASSETS}/static/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `${POSTHOG_INGEST}/:path*`,
      },
    ];
  },
  // Required for the PostHog proxy — a trailing-slash redirect would break the
  // capture endpoints.
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
