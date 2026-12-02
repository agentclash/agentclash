import fc from "fast-check";
import fs from "fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  collectBackendExampleRowsFromSource,
  collectEnvRowsFromGo,
  collectEnvRowsFromSource,
  readCallArgument,
  collectBackendExampleRows,
  loadCLISchema,
  renderConfigReference,
  parseConstMap,
  renderCLIReferenceFromSchema,
  renderCommandSection,
  renderEnvTable,
  resolveFallback,
  type CLISchema,
  type SchemaCommand,
  type SchemaFlag,
} from "./docs";

const ident = fc.stringMatching(/^[a-z][a-z0-9-]{0,8}$/);
const flagType = fc.constantFrom(
  "string",
  "bool",
  "int",
  "int64",
  "float64",
  "duration",
  "stringSlice",
  "stringArray",
);
const text = fc.stringMatching(/^[A-Za-z0-9 ,.:_-]{0,30}$/);

const flagArb: fc.Arbitrary<SchemaFlag> = fc.record(
  {
    name: ident,
    shorthand: fc.stringMatching(/^[a-z]$/),
    usage: text,
    type: flagType,
    default: fc.stringMatching(/^[A-Za-z0-9.-]{0,6}$/),
    required: fc.boolean(),
  },
  { requiredKeys: ["name"] },
);

const commandArb: fc.Arbitrary<SchemaCommand> = fc.letrec<{ cmd: SchemaCommand }>((tie) => ({
  cmd: fc.record(
    {
      name: ident,
      short: text,
      flags: fc.array(flagArb, { maxLength: 4 }),
      args: fc.array(fc.record({ name: ident, required: fc.boolean(), variadic: fc.boolean() }), { maxLength: 2 }),
      subcommands: fc.array(tie("cmd"), { maxLength: 3 }),
    },
    { requiredKeys: ["name"] },
  ),
})).cmd;

const schemaArb: fc.Arbitrary<CLISchema> = fc.record({
  global_flags: fc.array(flagArb, { maxLength: 3 }),
  commands: fc.array(commandArb, { maxLength: 4 }),
});

function allCommands(commands: SchemaCommand[]): SchemaCommand[] {
  return commands.flatMap((c) => [c, ...allCommands(c.subcommands ?? [])]);
}

function flagLine(flag: SchemaFlag) {
  return renderCommandSection({ name: "x", flags: [flag] }, 3).find((l) => l.startsWith("- "))!;
}

describe("CLI reference renderer properties", () => {
  it("never throws, is deterministic, and mentions every command and flag", () => {
    fc.assert(
      fc.property(schemaArb, (schema) => {
        const out = renderCLIReferenceFromSchema(schema);
        expect(renderCLIReferenceFromSchema(structuredClone(schema))).toBe(out);

        for (const cmd of allCommands(schema.commands ?? [])) {
          expect(out).toContain(`\`${cmd.name}`);
          if (cmd.short) expect(out).toContain(cmd.short);
          for (const flag of cmd.flags ?? []) expect(out).toContain(`\`--${flag.name}\``);
        }
        for (const flag of schema.global_flags ?? []) expect(out).toContain(`\`--${flag.name}\``);
      }),
    );
  });

  it("emits exactly one heading per command, nested one level deeper than its parent", () => {
    fc.assert(
      fc.property(commandArb, fc.integer({ min: 1, max: 6 }), (cmd, depth) => {
        const lines = renderCommandSection(cmd, depth);
        const headings = lines.filter((l) => /^#+ `/.test(l));
        expect(headings).toHaveLength(allCommands([cmd]).length);
        expect(lines[0].startsWith(`${"#".repeat(depth)} \``)).toBe(true);
        for (const h of headings) expect(h.match(/^#+/)![0].length).toBeLessThanOrEqual(6);
      }),
    );
    const deep = renderCommandSection(
      { name: "a", subcommands: [{ name: "b", subcommands: [{ name: "c" }] }] },
      5,
    ).filter((l) => l.startsWith("#"));
    expect(deep).toEqual(["##### `a`", "###### `b`", "###### `c`"]);
  });

  it("renders positional args and required markers", () => {
    fc.assert(
      fc.property(ident, ident, fc.boolean(), fc.boolean(), (name, arg, required, variadic) => {
        const lines = renderCommandSection({ name, args: [{ name: arg, required, variadic }] }, 3);
        const expected = required
          ? `<${arg}>${variadic ? "..." : ""}`
          : `[${arg}${variadic ? "..." : ""}]`;
        expect(lines[0]).toBe(`### \`${name} ${expected}\``);
      }),
    );
    fc.assert(
      fc.property(flagArb, (flag) => {
        const line = flagLine(flag);
        expect(line.includes("(required)")).toBe(Boolean(flag.required));
        expect(line.includes(`(\`-${flag.shorthand}\`)`)).toBe(Boolean(flag.shorthand));
      }),
    );
  });

  it("shows non-zero defaults and hides zero-value defaults", () => {
    fc.assert(
      fc.property(ident, fc.integer({ min: 1, max: 9999 }).map(String), (name, value) => {
        for (const type of ["int", "int64", "float64"]) {
          expect(flagLine({ name, type, default: value, usage: "u" })).toContain(
            `default: \`${value}\``,
          );
          expect(flagLine({ name, type, default: "0", usage: "u" })).not.toContain("default");
        }
      }),
    );
    expect(flagLine({ name: "a", type: "int", default: "-1", usage: "u" })).toContain("default: `-1`");
    expect(flagLine({ name: "a", type: "bool", default: "false", usage: "u" })).not.toContain("default");
    expect(flagLine({ name: "a", type: "bool", default: "true", usage: "u" })).toContain("default: `true`");
    expect(flagLine({ name: "a", type: "duration", default: "0s", usage: "u" })).not.toContain("default");
    expect(flagLine({ name: "a", type: "duration", default: "2m0s", usage: "u" })).toContain(
      "default: `2m0s`",
    );
    expect(flagLine({ name: "a", type: "stringSlice", default: "[]", usage: "u" })).not.toContain("default");
    expect(flagLine({ name: "a", type: "string", default: "x", usage: "u" })).toBe("- `--a` default: `x` — u");
    expect(flagLine({ name: "a", type: "string", default: "", usage: "u" })).toBe("- `--a` — u");
    expect(flagLine({ name: "a", type: "string", default: "0", usage: "u" })).toContain("default: `0`");
    expect(flagLine({ name: "a", type: "string", default: "false", usage: "u" })).toContain(
      "default: `false`",
    );
    expect(flagLine({ name: "a", type: "string", default: "0s", usage: "u" })).toContain("default: `0s`");
    expect(flagLine({ name: "a", type: "bool", default: "0", usage: "u" })).toContain("default: `0`");
    expect(flagLine({ name: "a", type: "int", default: "false", usage: "u" })).toContain("default: `false`");
    expect(flagLine({ name: "a", type: "int", default: "0.0", usage: "u" })).not.toContain("default");
    expect(flagLine({ name: "a", type: "string", usage: "u" })).toBe("- `--a` — u");
    expect(flagLine({ name: "a" })).toBe("- `--a` — ");
    expect(flagLine({ name: "a", shorthand: "b", required: true, default: "x", usage: "u" })).toBe(
      "- `--a` (`-b`) (required) default: `x` — u",
    );
  });

  it("sorts commands and flags by name", () => {
    fc.assert(
      fc.property(fc.uniqueArray(ident, { minLength: 2, maxLength: 6 }), (names) => {
        const out = renderCLIReferenceFromSchema({
          commands: names.map((name) => ({ name, flags: [{ name: `f-${name}`, usage: "u" }] })),
        });
        const headingOrder = [...out.matchAll(/^### `([^`]+)`/gm)].map((m) => m[1]);
        expect(headingOrder).toEqual([...names].sort((a, b) => a.localeCompare(b)));
        const flagOrder = [...out.matchAll(/^- `--f-([^`]+)`/gm)].map((m) => m[1]);
        expect(flagOrder).toEqual(headingOrder);
      }),
    );
    const globals = renderCLIReferenceFromSchema({
      global_flags: [
        { name: "zeta", usage: "z" },
        { name: "alpha", usage: "a" },
      ],
    });
    expect(globals.indexOf("--alpha")).toBeLessThan(globals.indexOf("--zeta"));
  });

  it("handles a missing schema", () => {
    const out = renderCLIReferenceFromSchema(null);
    expect(out).toContain("No persistent flags were discovered.");
    expect(out).toContain("## Command groups");
    expect(renderCLIReferenceFromSchema({})).toBe(out);
    expect(out).not.toMatch(/Stryker|undefined/);
    expect(out).not.toContain("### ");
    expect(renderCLIReferenceFromSchema({ global_flags: [{ name: "q", usage: "u" }] })).not.toContain(
      "No persistent flags",
    );
  });

  it("emits the section skeleton in order", () => {
    const out = renderCLIReferenceFromSchema({ commands: [{ name: "a", short: "S", flags: [{ name: "f", usage: "u" }] }] });
    expect(out).toBe(
      [
        "This page is generated from the CLI command schema (`agentclash schema --json`).",
        "",
        "## Global flags",
        "",
        "- No persistent flags were discovered.",
        "",
        "## Command groups",
        "",
        "### `a`",
        "",
        "S",
        "",
        "Flags",
        "",
        "- `--f` — u",
        "",
        "## Source pointers",
        "",
        "- `cli/cmd/testdata/schema_snapshot.json`",
        "- `cli/cmd/root.go`",
        "- `cli/cmd/schema.go`",
      ].join("\n"),
    );
  });
});

const helperName = fc.constantFrom(
  "envOrDefault",
  "boolEnvOrDefault",
  "intEnvOrDefault",
  "int64EnvOrDefault",
  "durationEnvOrDefault",
  "durationEnvOrDefaultAllowZero",
  "durationSecondsEnvOrDefault",
  "nonNegativeIntEnvOrDefault",
  "nonNegativeFloatEnvOrDefault",
  "floatEnvOrDefaultAllowZero",
  "someFutureEnvOrDefaultVariant",
);
const envName = fc.stringMatching(/^[A-Z][A-Z0-9_]{2,18}$/);
const goDefault = fc.stringMatching(/^[A-Za-z0-9_.<]{1,10}$/);

describe("env row collection properties", () => {
  it("collects each NAME once with the right default, whatever the helper name", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.tuple(envName, helperName, goDefault), {
          selector: (t) => t[0],
          minLength: 1,
          maxLength: 8,
        }),
        fc.boolean(),
        (calls, spaced) => {
          const body = calls
            .map(([n, h, d]) => `\tv, err := ${h}("${n}",${spaced ? "  " : ""}${d})`)
            .join("\n");
          const rows = collectEnvRowsFromSource(`func load() {\n${body}\n}`, "src.go");
          expect(rows.map((r) => r.name)).toEqual(
            calls.map((c) => c[0]).sort((a, b) => a.localeCompare(b)),
          );
          for (const [n, , d] of calls) {
            const row = rows.find((r) => r.name === n)!;
            expect(row.defaultValue).toBe(d);
            expect(row.source).toBe("src.go");
          }
        },
      ),
    );
  });

  it("deduplicates repeated reads and resolves const defaults", () => {
    fc.assert(
      fc.property(envName, goDefault, (name, value) => {
        const src = `const (\n\tdefaultX = ${value}\n)\nfoo := intEnvOrDefault("${name}", defaultX)\nbar := intEnvOrDefault("${name}", defaultX)`;
        const rows = collectEnvRowsFromSource(src, "s");
        expect(rows).toHaveLength(1);
        expect(rows[0].defaultValue).toBe(value);
      }),
    );
  });

  it("does not collect unrelated calls, comments or function definitions", () => {
    fc.assert(
      fc.property(envName, envName, (a, b) => {
        fc.pre(a !== b);
        const src = [
          `func envOrDefault(key string, fallback string) string {`,
          `x := otherHelper("${a}", 1)`,
          `y := fmt.Sprintf("${a}", 1)`,
          `z := os.Getenv("${b}")`,
        ].join("\n");
        const rows = collectEnvRowsFromSource(src, "s");
        expect(rows.map((r) => r.name)).toEqual([b]);
        expect(rows[0].defaultValue).toBeUndefined();
      }),
    );
    expect(
      collectEnvRowsFromSource(`x := optionalEnv("OPT_ONE")\ny := os.LookupEnv("LOOK_ONE")`, "s").map(
        (r) => r.name,
      ),
    ).toEqual(["LOOK_ONE", "OPT_ONE"]);
  });

  it("uses a known description or falls back to the source label", () => {
    const rows = collectEnvRowsFromSource(`x := intEnvOrDefault("ZZ_UNKNOWN_VAR", 1)`, "Some/File.go");
    expect(rows[0].description).toBe("Read by some/file.go.");
    const known = collectEnvRowsFromSource(`x := os.Getenv("AGENTCLASH_API_URL")`, "f");
    expect(known[0].description).toBe("Override the CLI API base URL.");
  });

  it("parses const blocks and single const lines", () => {
    const consts = parseConstMap(
      [
        "const (",
        "\t// comment = 1",
        "\talpha = 5,",
        "",
        "\tbeta   =   time.Second *  3",
        ")",
        "const gamma = 7",
      ].join("\n"),
    );
    expect(consts.get("alpha")).toBe("5");
    expect(consts.get("beta")).toBe("time.Second * 3");
    expect(consts.get("gamma")).toBe("7");
    expect(consts.size).toBe(3);
    expect(resolveFallback("  alpha ", consts)).toBe("5");
    expect(resolveFallback("  a   b ", new Map())).toBe("a b");
  });

  it("renders env tables with one row per variable", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ name: envName, defaultValue: fc.option(goDefault, { nil: undefined }) }),
          { maxLength: 5 },
        ),
        (items) => {
          const rows = items.map((i) => ({ ...i, source: "s", description: "d" }));
          const lines = renderEnvTable("Title", rows);
          expect(lines.slice(0, 4)).toEqual([
            "## Title",
            "",
            "| Variable | Default | Description |",
            "| --- | --- | --- |",
          ]);
          expect(lines.filter((l) => l.startsWith("| `"))).toHaveLength(rows.length);
          rows.forEach((r, i) => {
            expect(lines[4 + i]).toBe(
              `| \`${r.name}\` | ${r.defaultValue ? `\`${r.defaultValue}\`` : "—"} | d |`,
            );
          });
          expect(lines[lines.length - 1]).toBe("");
        },
      ),
    );
  });
});

describe("const parsing edge cases", () => {
  it("only strips a trailing comma and keeps inner commas", () => {
    const consts = parseConstMap("const (\n\th = f(1,2),\n)\nconst g = f(3,4),\nconst k = 77");
    expect(consts.get("h")).toBe("f(1,2)");
    expect(consts.get("g")).toBe("f(3,4)");
    expect(consts.get("k")).toBe("77");
  });

  it("reads arbitrarily nested call arguments up to the closing parenthesis", () => {
    const expr: fc.Arbitrary<string> = fc.letrec<{ e: string }>((tie) => ({
      e: fc.oneof(
        { depthSize: "small", withCrossShrink: true },
        fc.stringMatching(/^[A-Za-z0-9_.*+ ]{1,8}$/).filter((v) => v.trim().length > 0),
        fc.tuple(fc.stringMatching(/^[A-Za-z_]\w{0,5}$/), fc.array(tie("e"), { maxLength: 3 })).map(
          ([fn, args]) => `${fn}(${args.join(", ")})`,
        ),
      ),
    })).e;
    fc.assert(
      fc.property(expr, (value) => {
        const prefix = 'x := intEnvOrDefault("N", ';
        const src = `${prefix}${value}) + rest()`;
        const start = prefix.length;
        expect(readCallArgument(src, start)).toBe(value);
      }),
    );
  });

  it("keeps call-expression defaults whole", () => {
    const rows = collectEnvRowsFromSource(
      [
        'id, err := envOrDefault("WORKER_IDENTITY", defaultWorkerIdentity())',
        'n, err := intEnvOrDefault("MAX", int(math.Max(1, 2)))',
        'p, err := envOrDefault("PATH_SEP", ")")',
        'q, err := envOrDefault("UNCLOSED", "x"',
        'd, err := durationEnvOrDefault("WAIT", time.Duration(5) * time.Second)',
      ].join("\n"),
      "s",
    );
    expect(Object.fromEntries(rows.map((r) => [r.name, r.defaultValue]))).toEqual({
      WORKER_IDENTITY: "defaultWorkerIdentity()",
      MAX: "int(math.Max(1, 2))",
      PATH_SEP: '")"',
      WAIT: "time.Duration(5) * time.Second",
    });
  });

  it("skips parentheses inside string, raw string and rune literals", () => {
    const rows = collectEnvRowsFromSource(
      [
        'a, _ := envOrDefault("ESCAPED", "x\\")y")',
        'b, _ := envOrDefault("RAW", `p\\)q`)',
        "c, _ := envOrDefault(\"RUNE\", string(')'))",
        'd, _ := envOrDefault("DQ", "(")',
        'e, _ := envOrDefault("RAW_TRAILING_BACKSLASH", `C:\\dir\\`)',
      ].join("\n"),
      "s",
    );
    expect(Object.fromEntries(rows.map((r) => [r.name, r.defaultValue]))).toEqual({
      ESCAPED: '"x\\")y"',
      RAW: "`p\\)q`",
      RUNE: "string(')')",
      DQ: '"("',
      RAW_TRAILING_BACKSLASH: "`C:\\dir\\`",
    });
  });

  it("only reads const blocks that start a line", () => {
    const consts = parseConstMap("x := fooconst (\n\tz = 1\n)\nconst (\n\ty = 2\n)");
    expect(consts.has("z")).toBe(false);
    expect(consts.get("y")).toBe("2");
  });

  it("reads a whole const block even when values or comments contain parentheses", () => {
    const source = [
      "const (",
      "\ta = time.Duration(5) * time.Minute",
      "\t// Swept hourly (default 24h, cleared on claim).",
      "\tb = time.Hour",
      "",
      "\tc    = 100",
      ")",
      "",
      "func f() (int, error) { return 0, nil }",
    ].join("\n");
    const consts = parseConstMap(source);
    expect(consts.get("a")).toBe("time.Duration(5) * time.Minute");
    expect(consts.get("b")).toBe("time.Hour");
    expect(consts.get("c")).toBe("100");
    expect(consts.size).toBe(3);
  });

  it("tolerates odd spacing and ignores non-assignment lines", () => {
    const consts = parseConstMap(
      "const(\n\ta=1\n\tfoo.bar\n\tnot an assignment\n\tx y = 9\n)\nconst   spaced= 22\nconst tight=5\n  const indented = 3\nvar z = 4",
    );
    expect(consts.get("a")).toBe("1");
    expect(consts.get("spaced")).toBe("22");
    expect(consts.get("tight")).toBe("5");
    expect([...consts.keys()].sort()).toEqual(["a", "spaced", "tight"]);
  });

  it("strips the trailing comma of single-line consts", () => {
    expect(parseConstMap("const g = 7,").get("g")).toBe("7");
    expect(parseConstMap("const g = 7,").get("g")).not.toContain("Stryker");
  });
});

describe("backend example env parsing", () => {
  it("parses KEY=VALUE lines, skipping blanks, comments and malformed lines", () => {
    const rows = collectBackendExampleRowsFromSource(
      [
        "# comment",
        "",
        "  ZED=last  ",
        "ALPHA=a=b",
        "EMPTY=",
        "=novalue",
        "noequals",
        "#COMMENTED=1",
        "AGENTCLASH_API_URL=http://x",
      ].join("\r\n"),
    );
    expect(rows.map((r) => r.name)).toEqual(["AGENTCLASH_API_URL", "ALPHA", "EMPTY", "ZED"]);
    expect(rows.find((r) => r.name === "ALPHA")!.defaultValue).toBe("a=b");
    expect(rows.find((r) => r.name === "EMPTY")!.defaultValue).toBe("");
    expect(rows.find((r) => r.name === "ZED")!.defaultValue).toBe("last");
    const known = rows.find((r) => r.name === "AGENTCLASH_API_URL")!;
    expect(known.description).toBe("Override the CLI API base URL.");
    const plain = rows.find((r) => r.name === "ALPHA")!;
    expect(plain.description).toBe("Present in the backend example environment file.");
    expect(plain.source).toBe("backend/.env.example");
  });

  it("handles unix line endings and a lone leading equals sign", () => {
    const rows = collectBackendExampleRowsFromSource("A=1\nB=2\n=3");
    expect(rows.map((r) => `${r.name}:${r.defaultValue}`)).toEqual(["A:1", "B:2"]);
  });
});

describe("file-backed generators", () => {
  afterEach(() => vi.restoreAllMocks());

  it("degrades gracefully when source files are missing", () => {
    vi.spyOn(fs, "existsSync").mockReturnValue(false);
    expect(loadCLISchema()).toBeNull();
    expect(collectEnvRowsFromGo("/nope.go", "x")).toEqual([]);
    expect(collectBackendExampleRows()).toEqual([]);
    const out = renderConfigReference();
    expect(out).not.toContain("Stryker");
    expect(out.match(/^\| `/gm)).toBeNull();
  });

  it("labels each table's rows with its own source file", () => {
    const real = fs.readFileSync;
    vi.spyOn(fs, "readFileSync").mockImplementation(((file: fs.PathOrFileDescriptor, ...rest: unknown[]) => {
      const name = String(file);
      if (name.endsWith("backend/internal/api/config.go")) return 'x := os.Getenv("ZZ_API_ONLY")';
      if (name.endsWith("backend/internal/worker/config.go")) return 'x := os.Getenv("ZZ_WORKER_ONLY")';
      if (name.endsWith("cli/internal/config/manager.go")) return 'x := os.Getenv("ZZ_CLI_ONLY")';
      return (real as (...args: unknown[]) => unknown)(file, ...rest);
    }) as typeof fs.readFileSync);
    const out = renderConfigReference();
    expect(out).toContain("| `ZZ_API_ONLY` | — | Read by backend/internal/api/config.go. |");
    expect(out).toContain("| `ZZ_WORKER_ONLY` | — | Read by backend/internal/worker/config.go. |");
    expect(out).toContain("| `ZZ_CLI_ONLY` | — | Read by cli/internal/config/manager.go. |");
  });

  it("loads the checked-in schema snapshot", () => {
    const schema = loadCLISchema();
    expect(schema?.commands?.length).toBeGreaterThan(10);
    expect(schema?.global_flags?.some((f) => f.name === "json")).toBe(true);
  });

  it("renders the config reference sections in order with populated tables", () => {
    const out = renderConfigReference();
    const headings = out.split("\n").filter((l) => l.startsWith("## "));
    expect(headings).toEqual([
      "## CLI precedence",
      "## API Server Environment",
      "## Worker Environment",
      "## CLI Environment",
      "## Backend Example Environment",
      "## Source pointers",
    ]);
    expect(out.startsWith("This page is generated from the config readers in the API server, worker, CLI, and the checked-in backend example environment file.\n\n## CLI precedence\n\n- API URL: `--api-url > AGENTCLASH_API_URL > saved user config > http://localhost:8080`\n- Workspace: `--workspace > AGENTCLASH_WORKSPACE > project config > user config`\n- Output format: `--json > --output > user config > table`\n\n## API Server Environment\n\n| Variable | Default | Description |\n| --- | --- | --- |\n")).toBe(true);
    expect(out.endsWith("## Source pointers\n\n- `backend/internal/api/config.go`\n- `backend/internal/worker/config.go`\n- `cli/internal/config/manager.go`\n- `backend/.env.example`")).toBe(true);
    // source labels attach to each table's rows
    expect(out).toContain("Read by backend/internal/api/config.go.");
    expect(out).toContain("Read by backend/internal/worker/config.go.");
    for (const section of out.split("\n## ").slice(2, 6)) {
      expect(section.match(/^\| `/gm)?.length ?? 0).toBeGreaterThan(0);
    }
  });
});
