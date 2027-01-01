export type SeoPageTier = "S" | "A" | "B";

export type SeoPageWorkflowStep = {
  title: string;
  text: string;
};

export type SeoPageStepChecks = {
  title: string;
  description: string;
  rows: Array<{
    step: string;
    question: string;
    agentclash: string;
    doc: { label: string; href: string };
  }>;
};

export type SeoPageFaqItem = {
  question: string;
  answer: string;
};

export type SeoPageRelatedLink = {
  title: string;
  text: string;
  href: string;
};

export type SeoPageBreadcrumb = {
  name: string;
  url: string;
};

export type SeoPageAnswer = {
  title: string;
  paragraphs: string[];
};

export type SeoPageChecklist = {
  title: string;
  description: string;
  rows: Array<{
    check: string;
    rule: string;
    agentclash: string;
    doc: { label: string; href: string };
  }>;
};

export type SeoPageConfig = {
  path: string;
  tier: SeoPageTier;
  keyword: string;
  intent: string;
  pageTitle: string;
  metaDescription: string;
  socialImageAlt: string;
  eyebrow: string;
  h1: string;
  heroDescription: string;
  // Optional short answer and comparison checklist, rendered right after the hero.
  answer?: SeoPageAnswer;
  checklist?: SeoPageChecklist;
  editorial: { title: string; example: string; limitation: string };
  proofSectionTitle: string;
  proofSectionDescription: string;
  proofPoints: string[];
  // Optional table of what to check at each agent step, rendered after the proof points.
  stepChecks?: SeoPageStepChecks;
  workflowSectionTitle: string;
  workflow: SeoPageWorkflowStep[];
  docsSectionTitle: string;
  docsSectionDescription: string;
  relatedLinks: SeoPageRelatedLink[];
  faqSectionTitle: string;
  faqItems: SeoPageFaqItem[];
  applicationSubCategory: string;
  breadcrumbs: SeoPageBreadcrumb[];
  schemaId: string;
  searchKeywords: string;
  sitemapTitle: string;
  sitemapDescription: string;
};
