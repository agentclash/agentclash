import { FactualPage, factualMetadata } from "@/components/marketing/factual-page";
import { FACTUAL_PAGES } from "@/lib/factual-pages";

export const metadata = factualMetadata(FACTUAL_PAGES.press);

export default function PressPage() {
  return <FactualPage page={FACTUAL_PAGES.press} />;
}
