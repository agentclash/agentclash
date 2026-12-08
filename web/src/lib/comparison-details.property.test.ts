import fc from "fast-check";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InlineText, Sources } from "@/app/compare/_components/detailed-comparison";
import {
  absoluteSourceHref,
  escapeTableCell,
  isExternalSource,
  lastCheckedLabel,
} from "./comparison-details";

const hostLabel = fc.stringMatching(/^[a-z][a-z0-9]{0,11}$/);
const pathSegment = fc.stringMatching(/^[a-z0-9._~-]{0,12}$/);
const plainText = fc.stringMatching(/^[A-Za-z0-9 .,:;()-]{0,40}$/);

function decode(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'");
}

describe("comparison source helpers (properties)", () => {
  it("treats any https URL with a dotted host as external", () => {
    fc.assert(
      fc.property(hostLabel, hostLabel, pathSegment, (sub, tld, rest) => {
        expect(isExternalSource(`https://${sub}.${tld}/${rest}`)).toBe(true);
      }),
    );
  });

  it("never treats site-relative or non-https hrefs as external", () => {
    fc.assert(
      fc.property(pathSegment, hostLabel, (rest, host) => {
        expect(isExternalSource(`/${rest}`)).toBe(false);
        expect(isExternalSource(`http://${host}.com/${rest}`)).toBe(false);
        expect(isExternalSource(`x https://${host}.com/${rest}`)).toBe(false);
      }),
    );
  });

  it("prefixes only site-relative hrefs with the origin", () => {
    fc.assert(
      fc.property(pathSegment, hostLabel, (rest, host) => {
        const origin = `https://${host}.test`;
        expect(absoluteSourceHref(`/${rest}`, origin)).toBe(`${origin}/${rest}`);
        const external = `https://${host}.example/${rest}`;
        expect(absoluteSourceHref(external, origin)).toBe(external);
      }),
    );
  });

  it("formats any ISO day as a UTC last-checked label", () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date("2000-01-01T00:00:00Z"), max: new Date("2099-12-31T00:00:00Z"), noInvalidDate: true }),
        (date) => {
          const day = date.toISOString().slice(0, 10);
          expect(lastCheckedLabel(day)).toBe(`Last checked ${day} (UTC)`);
        },
      ),
    );
  });

  it("escapes every pipe in a table cell and changes nothing else", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z |\\]{0,40}$/), (text) => {
        const escaped = escapeTableCell(text);
        const specials = (text.match(/[|\\]/g) ?? []).length;
        expect(escaped.length).toBe(text.length + specials);
        // Undo the escaping left to right: the original text comes back.
        expect(escaped.replace(/\\([\\|])/g, "$1")).toBe(text);
        // Reading escape pairs left to right, no bare pipe is left over.
        expect(escaped.replace(/\\[\\|]/g, "")).not.toContain("|");
      }),
    );
  });

  it("folds newlines so a cell stays on one table row", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z \n]{0,40}$/), (text) => {
        const escaped = escapeTableCell(text);
        expect(escaped).not.toContain("\n");
        expect(escaped.replace(/ /g, "")).toBe(text.replace(/[ \n]/g, ""));
      }),
    );
    expect(escapeTableCell("a \n  b")).toBe("a b");
    expect(escapeTableCell("a\\|b")).toBe("a\\\\\\|b");
  });
});

describe("InlineText (properties)", () => {
  it("renders backtick spans as code and keeps every other character", () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(plainText, plainText), { maxLength: 4 }), plainText, (pairs, tail) => {
        const nonEmptyCode = pairs.filter(([, code]) => code.length > 0);
        const text =
          pairs.map(([before, code]) => `${before}${code.length > 0 ? `\`${code}\`` : ""}`).join("") + tail;
        const html = renderToStaticMarkup(createElement(InlineText, { text }));
        expect((html.match(/<code/g) ?? []).length).toBe(nonEmptyCode.length);
        expect(decode(html)).toBe(text.replace(/`/g, ""));
      }),
    );
  });

  it("leaves a lone or empty backtick pair as plain text", () => {
    for (const text of ["a ` b", "``", "x `` y", "ends with `", "` starts", "`"]) {
      const html = renderToStaticMarkup(createElement(InlineText, { text }));
      expect(html).not.toContain("<code");
      expect(decode(html)).toBe(text);
    }
  });
});

describe("Sources (properties)", () => {
  it("labels the count correctly and opens only external links in a new tab", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.tuple(fc.boolean(), hostLabel, pathSegment), {
          minLength: 1,
          maxLength: 4,
          selector: ([external, host, rest]) => `${external}${host}${rest}`,
        }),
        (specs) => {
          const sources = specs.map(([external, host, rest], index) => ({
            label: `Label ${index}`,
            href: external ? `https://${host}.example/${rest}` : `/docs/${host}${rest}`,
          }));
          const html = renderToStaticMarkup(createElement(Sources, { sources }));
          expect(decode(html)).toBe(
            `${sources.length === 1 ? "Source" : "Sources"}: ${sources.map((source) => source.label).join(", ")}`,
          );
          expect((html.match(/<a /g) ?? []).length).toBe(sources.length);
          expect((html.match(/target="_blank"/g) ?? []).length).toBe(
            specs.filter(([external]) => external).length,
          );
        },
      ),
    );
  });

  it("renders nothing for an empty source list", () => {
    expect(renderToStaticMarkup(createElement(Sources, { sources: [] }))).toBe("");
  });
});
