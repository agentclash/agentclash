import { withAuth } from "@workos-inc/authkit-nextjs";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  JsonLd,
  SITE_URL,
  faqSchema,
  organizationSchema,
  productSchema,
  softwareSourceCodeSchema,
  websiteSchema,
} from "@/components/marketing/json-ld";
import { HOME_FAQ } from "@/lib/home-faq";
import { AGENT_EVALUATION_FEATURES } from "@/lib/seo-features";
import { isReturningVisitor } from "@/lib/auth/returning";
import type { CliRelease } from "@/lib/cli-release";
import { getLatestCliRelease } from "@/lib/cli-release-source";
import { markdownAlternate } from "@/lib/seo";
import HomePage from "./landing";

// Homepage title/meta lead with the category buyers search, not just the
// brand. Brand-only titles give Google no reason to rank for "ai agent
// evals", "agent benchmark", "agent workflow testing", "langsmith
// alternative", etc. Keep the title under ~60 chars so it isn't truncated.
const HOME_TITLE = "AgentClash - Open-source AI agent evals & benchmarks";
const HOME_DESCRIPTION =
  "Build, replay, score, and regression-test AI agents with open-source evals, traces, benchmarks, and CI gates. A LangSmith alternative for agent workflow testing and prompt regression testing.";
const HOME_SOCIAL_IMAGE_ALT =
  "AgentClash: find where your agent broke, replay failures and gate releases.";

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: "/",
    types: markdownAlternate("/"),
  },
  keywords: [
    "AI agent evals",
    "agent evaluation",
    "LLM agent evaluation",
    "agent benchmark",
    "agent workflow testing",
    "prompt regression testing",
    "agent regression testing",
    "agent testing CI",
    "agent drift",
    "trace replay",
    "agent observability open source",
    "evals for AI agents",
    "LangSmith alternative",
    "open-source agent evals",
    "coding agent benchmark",
  ],
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: "/",
    type: "website",
    locale: "en_US",
    siteName: "AgentClash",
    // Next.js replaces the layout's openGraph and twitter objects instead of
    // merging them, so the images have to be repeated here.
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: HOME_SOCIAL_IMAGE_ALT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [{ url: "/twitter-image.png", alt: HOME_SOCIAL_IMAGE_ALT }],
  },
};

// softwareVersion is the latest CLI release (the npm package listed in
// sameAs), read from the same changelog as the visible homepage note. It is
// left out when the changelog cannot be read.
function softwareApplicationSchema(release: CliRelease | null) {
  return productSchema({
    name: "AgentClash",
    description:
      "Open-source AI agent evaluation platform for finding agent failures on real tasks, replaying every step, promoting regressions, and gating releases on scorecards.",
    url: SITE_URL,
    applicationSubCategory: "AI agent evaluation platform",
    softwareVersion: release?.version,
    featureList: AGENT_EVALUATION_FEATURES,
  });
}

export default async function RootPage() {
  const { user } = await withAuth();
  if (user) redirect("/dashboard");
  const returning = await isReturningVisitor();
  const cliRelease = getLatestCliRelease();
  return (
    <>
      <JsonLd
        id="agentclash-homepage-schema"
        data={[
          softwareApplicationSchema(cliRelease),
          softwareSourceCodeSchema(),
          organizationSchema(),
          websiteSchema(),
          faqSchema(HOME_FAQ),
        ]}
      />
      <HomePage returning={returning} cliRelease={cliRelease} />
    </>
  );
}
