import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pricingSummary } from "@/lib/factual-pages";
import type { Tier } from "@/lib/pricing-data";

// A price part is either present (one or more words, possibly multiword like "/ month")
// or blank. Words never contain commas, so ", " only ever separates tiers.
const words = fc
  .array(fc.stringMatching(/^[A-Za-z0-9$/]{1,6}$/), { minLength: 1, maxLength: 3 })
  .map((ws) => ws.join(" "));
const blank = fc.constantFrom("", " ", "   ", "\t");
const part = fc.oneof(
  words.map((text) => ({ raw: text, present: text as string | null })),
  blank.map((raw) => ({ raw, present: null as string | null })),
);

// Yearly prices use a character outside the monthly alphabet, so it can only appear if
// the function reads the wrong period.
const YEARLY_MARKER = "~yearly~";

const tierCase = fc.record({ name: words, value: part, suffix: part });

function toTier(c: { name: string; value: { raw: string }; suffix: { raw: string } }): Tier {
  return {
    name: c.name,
    prices: {
      monthly: { value: c.value.raw, suffix: c.suffix.raw },
      yearly: { value: YEARLY_MARKER, suffix: YEARLY_MARKER },
    },
    blurb: "",
    cta: { label: "", href: "" },
    features: [],
    shader: { colorA: "", colorB: "" },
  };
}

describe("pricingSummary properties", () => {
  it("emits one entry per tier, in order, built only from present monthly parts", () => {
    fc.assert(
      fc.property(fc.array(tierCase, { maxLength: 6 }), (cases) => {
        const summary = pricingSummary(cases.map(toTier));
        const expected = cases
          .map((c) => {
            let entry = c.name;
            if (c.value.present !== null) entry += ` ${c.value.present}`;
            if (c.suffix.present !== null) entry += ` ${c.suffix.present}`;
            return entry;
          })
          .join(", ");
        expect(summary).toBe(expected);
        expect(summary).not.toContain(YEARLY_MARKER);
        expect(summary).not.toMatch(/\t|\s{2,}|^\s|\s$/);
      }),
    );
  });
});
