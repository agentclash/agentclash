package doccheck

import (
	"reflect"
	"strings"
	"testing"

	"github.com/spf13/cobra"
	"github.com/spf13/pflag"
)

func noop(*cobra.Command, []string) error { return nil }

// testTree builds: agentclash {replay {get <id>}, run {create, list (alias ls)},
// compare {gate}, version} with persistent --json, -o/--output, -q/--quiet and
// --query (alias --jq through the global normalization func) on the root.
func testTree() *cobra.Command {
	root := &cobra.Command{Use: "agentclash"}
	root.PersistentFlags().Bool("json", false, "")
	root.PersistentFlags().StringP("output", "o", "", "")
	root.PersistentFlags().BoolP("quiet", "q", false, "")
	root.PersistentFlags().String("query", "", "")
	root.SetGlobalNormalizationFunc(func(_ *pflag.FlagSet, name string) pflag.NormalizedName {
		if name == "jq" {
			name = "query"
		}
		return pflag.NormalizedName(name)
	})

	replay := &cobra.Command{Use: "replay"}
	get := &cobra.Command{Use: "get <id>", Args: cobra.ExactArgs(1), RunE: noop}
	get.Flags().Int("limit", 50, "")
	get.Flags().Bool("follow", false, "")
	get.Flags().Duration("timeout", 0, "")
	get.Flags().Int64("since", 0, "")
	get.Flags().Uint("page", 0, "")
	get.Flags().Float64("ratio", 0, "")
	get.Flags().CountP("verbose", "v", "")
	get.Flags().StringArray("tag", nil, "")
	replay.AddCommand(get)

	run := &cobra.Command{Use: "run"}
	create := &cobra.Command{Use: "create", Args: cobra.NoArgs, RunE: noop}
	create.Flags().StringSlice("deployments", nil, "")
	create.Flags().String("name", "", "")
	list := &cobra.Command{Use: "list", Aliases: []string{"ls"}, RunE: noop}
	run.AddCommand(create, list)

	compare := &cobra.Command{Use: "compare"}
	gate := &cobra.Command{Use: "gate", Args: cobra.NoArgs, RunE: noop}
	gate.Flags().String("baseline", "", "")
	gate.Flags().String("candidate", "", "")
	_ = gate.MarkFlagRequired("baseline")
	_ = gate.MarkFlagRequired("candidate")
	compare.AddCommand(gate)

	version := &cobra.Command{Use: "version", RunE: noop}
	root.AddCommand(replay, run, compare, version)
	return root
}

func TestExtractCommandsSplitsChainsAndPipes(t *testing.T) {
	content := strings.Join([]string{
		"```bash",
		"echo ready && agentclash replay rewind id",
		"agentclash version; agentclash run list",
		"agentclash run list --json | jq '.items | length'",
		"false || agentclash run ls &",
		"AGENTCLASH_TOKEN=x FOO_2=y agentclash version",
		"agentclash run create --name 'a && b; c | d' # a comment",
		"# agentclash replay rewind in a comment",
		"agentclash\tversion",
		"echo \"x \\\" && y\" && agentclash version",
		"=x agentclash version",
		"2X=1 agentclash version",
		"```",
	}, "\n")

	got := ExtractCommands(content)
	want := []string{
		"agentclash replay rewind id",
		"agentclash version",
		"agentclash run list",
		"agentclash run list --json",
		"agentclash run ls",
		"agentclash version",
		"agentclash run create --name 'a && b; c | d'",
		"agentclash\tversion",
		"agentclash version",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ExtractCommands:\n got %q\nwant %q", got, want)
	}
}

func TestExtractCommands(t *testing.T) {
	content := strings.Join([]string{
		"agentclash run list outside a fence is ignored",
		"```bash",
		"agentclash replay get abc",
		"$ agentclash version",
		"echo not ours",
		"agentclashx run list",
		"agentclash run create \\",
		"  --name nightly",
		"agentclash",
		"```",
		"```yaml",
		"agentclash run list",
		"```",
		"```",
		"agentclash run list",
		"```",
		"```sh",
		"agentclash run ls",
		"```",
		"```console",
		"agentclash run list",
		"```",
		"```Shell",
		"agentclash version",
		"```",
	}, "\n")

	got := ExtractCommands(content)
	want := []string{
		"agentclash replay get abc",
		"agentclash version",
		"agentclash run create --name nightly",
		"agentclash",
		"agentclash run ls",
		"agentclash run list",
		"agentclash version",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ExtractCommands:\n got %q\nwant %q", got, want)
	}
}

func TestExtractCommandsSkipsAssignmentOnlySegments(t *testing.T) {
	got := ExtractCommands("```bash\nFOO=1\nFOO=1 BAR=2; agentclash version\n```")
	if !reflect.DeepEqual(got, []string{"agentclash version"}) {
		t.Fatalf("got %q", got)
	}
}

func TestSplitShellSegments(t *testing.T) {
	cases := map[string][]string{
		`a "b\`:                 {`a "b\`},
		`a "b\" ; c" ; d`:       {`a "b\" ; c"`, "d"},
		`a 'b ; c' ; d`:         {`a 'b ; c'`, "d"},
		"a && b || c | d ; e &": {"a", "b", "c", "d", "e"},
		"# all comment":         nil,
		"a # comment ; b":       {"a"},
		"a\t# comment":          {"a"},
		"a#b ; c":               {"a#b", "c"},
		"a #comment ; b":        {"a"},
		"a# b ; c":              {"a# b", "c"},
		"  ":                    nil,
		// Command substitution, bare and inside double quotes. The inner
		// command comes first; the outer one sees the placeholder "0".
		"X=$(a b) c":          {"a b", "X=0 c"},
		`X="$(a 'b)' c)" ; d`: {"a 'b)' c", `X="0"`, "d"},
		"X='$(a b)' ; c":      {"X='$(a b)'", "c"},
		`X="\$(a b)" ; c`:     {`X="\$(a b)"`, "c"},
		`X="\\$(a b)" ; c`:    {"a b", `X="\\0"`, "c"},
		"a $(b $(c) d) e":     {"c", "b 0 d", "a 0 e"},
		"a $(b | c) d":        {"b", "c", "a 0 d"},
		"a ) b":               {"a ) b"},
		"a $(b":               {"b", "a 0"},
		"a $(b # c":           {"b", "a 0"},
		"a $":                 {"a $"},
		// Unquoted escapes and ( ... ) subshell groups.
		`X=$(a b\) c) ; d`: {`a b\) c`, "X=0", "d"},
		`a \; b`:           {`a \; b`},
		`a \`:              {`a \`},
		"X=$( (a b); c) d": {"a b", "c", "X=0 d"},
		"(a b) && c":       {"a b", "c"},
		"(a (b) c)":        {"a", "b", "c"},
		"a ) b ( c":        {"a ) b", "c"},
		`X="(a)" ; b`:      {`X="(a)"`, "b"},
		"X=$(a) (b)":       {"a", "X=0", "b"},
		"X=$((a) b) c":     {"a", "b", "X=0 c"},
		"(a $(b) c) d":     {"b", "a 0 c", "d"},
		`X='a\' ; b`:       {`X='a\'`, "b"},
	}
	for in, want := range cases {
		if got := splitShellSegments(in); !reflect.DeepEqual(got, want) {
			t.Errorf("splitShellSegments(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestExtractCommandsFindsCommandSubstitutions(t *testing.T) {
	content := strings.Join([]string{
		"```bash",
		"BUILD_ID=$(agentclash build create --name a --json --query '.id')",
		`VERSION_ID="$(agentclash build version create "$BUILD_ID" --template t --json --query '.id')"`,
		"echo '$(agentclash replay rewind x)'",
		"agentclash build version ready \"$(cat id.txt)\"",
		"```",
	}, "\n")
	got := ExtractCommands(content)
	want := []string{
		"agentclash build create --name a --json --query '.id'",
		`agentclash build version create "$BUILD_ID" --template t --json --query '.id'`,
		`agentclash build version ready "0"`,
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ExtractCommands:\n got %q\nwant %q", got, want)
	}
}

func TestIsEnvAssignment(t *testing.T) {
	yes := []string{"A=1", "Z=1", "a=1", "z=1", "_=1", "A0=1", "A9=", "AZaz_09=x", "X=a=b"}
	no := []string{"=1", "1A=1", "9=1", "@=1", "[=1", "`=1", "{=1", "A/=1", "A:=1", "A-B=1", "A", "agentclash"}
	for _, w := range yes {
		if !isEnvAssignment(w) {
			t.Errorf("isEnvAssignment(%q) = false, want true", w)
		}
	}
	for _, w := range no {
		if isEnvAssignment(w) {
			t.Errorf("isEnvAssignment(%q) = true, want false", w)
		}
	}
}

func TestExtractCommandsResetsContinuationAtFenceEnd(t *testing.T) {
	content := "```bash\necho a \\\n```\n```bash\nagentclash version\n```"
	got := ExtractCommands(content)
	if !reflect.DeepEqual(got, []string{"agentclash version"}) {
		t.Fatalf("got %q", got)
	}
}

func TestTokenize(t *testing.T) {
	cases := []struct {
		in   string
		want []string
	}{
		{"", nil},
		{"   ", nil},
		{"a b\tc", []string{"a", "b", "c"}},
		{"a  b", []string{"a", "b"}},
		{`--title "Times out on 429"`, []string{"--title", "Times out on 429"}},
		{`'single quoted' x`, []string{"single quoted", "x"}},
		{`"a \"b\" c"`, []string{`a "b" c`}},
		{`''`, []string{""}},
		{`""`, []string{""}},
		{`ab"cd"ef`, []string{"abcdef"}},
		{`'a\b'`, []string{`a\b`}},
		{`"it's"`, []string{"it's"}},
		{`'say "hi"'`, []string{`say "hi"`}},
	}
	for _, tc := range cases {
		got, err := Tokenize(tc.in)
		if err != nil {
			t.Fatalf("Tokenize(%q) error: %v", tc.in, err)
		}
		if !reflect.DeepEqual(got, tc.want) {
			t.Errorf("Tokenize(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestTokenizeUnterminatedQuote(t *testing.T) {
	for _, in := range []string{`"abc`, `'abc`, `a "b`, `"a\"`, `"abc\`} {
		if _, err := Tokenize(in); err == nil {
			t.Errorf("Tokenize(%q) want error", in)
		}
	}
}

func TestCheckAccepts(t *testing.T) {
	root := testTree()
	for _, line := range []string{
		"agentclash version",
		"agentclash replay get <run-agent-id>",
		"agentclash replay get abc --limit 20",
		"agentclash replay get abc --limit=20",
		"agentclash replay get --limit 20 abc",
		"agentclash replay get abc --follow",
		"agentclash replay get abc --json",
		"agentclash replay get abc -o json",
		"agentclash replay get abc -q",
		"agentclash run create --deployments a --deployments b --name \"nightly run\"",
		"agentclash run ls",
		"agentclash run list extra args allowed",
		"agentclash replay get -- -dash-id",
		"agentclash replay get -",
		"agentclash --json replay get abc",
		"agentclash -o json replay get abc",
		"agentclash --output=json replay get abc",
		"agentclash replay --json get abc",
		"agentclash replay get abc -ojson",
		"agentclash replay get abc --json --jq .steps",
		"agentclash replay get abc -qv",
		"agentclash replay get abc --timeout 30s --since 5 --page 2 --ratio 0.5 --tag a --tag b",
		"agentclash compare gate --baseline <baseline-run-id> --candidate <candidate-run-id>",
		"agentclash compare gate --candidate=c --baseline=b",
	} {
		if err := Check(root, line); err != nil {
			t.Errorf("Check(%q) unexpected error: %v", line, err)
		}
	}
}

func TestCheckRejects(t *testing.T) {
	root := testTree()
	cases := map[string]string{
		"agentclash":                              "names no subcommand",
		"agentclash nope":                         "names no subcommand",
		"other version":                           "does not start with",
		"":                                        "does not start with",
		"agentclash replay":                       "command group",
		"agentclash replay nope":                  "command group",
		"agentclash replay get":                   "accepts 1 arg",
		"agentclash replay get a b":               "accepts 1 arg",
		"agentclash replay get abc --nope":        "unknown flag: --nope",
		"agentclash replay get abc -z":            "unknown shorthand flag: 'z'",
		"agentclash replay get abc -lo":           "unknown shorthand flag: 'l'",
		"agentclash replay get abc --limit":       "flag needs an argument",
		"agentclash replay get abc -o":            "flag needs an argument",
		"agentclash run create extra":             "unknown command",
		"agentclash run create --deployments":     "flag needs an argument",
		"agentclash run create --name \"broken":   "unterminated quote",
		"agentclash run create --limit 3":         "unknown flag: --limit",
		"agentclash version --deployments a":      "unknown flag: --deployments",
		"agentclash replay get id --limit=banana": "invalid argument \"banana\"",
		"agentclash replay get id --limit banana": "invalid argument \"banana\"",
		"agentclash replay get id --timeout 5":    "invalid argument \"5\"",
		"agentclash replay get id --since x":      "invalid argument \"x\"",
		"agentclash replay get id --page -1":      "invalid argument \"-1\"",
		"agentclash replay get id --ratio x":      "invalid argument \"x\"",
		"agentclash replay get id --follow=maybe": "invalid argument \"maybe\"",
		"agentclash compare gate":                 "required flag(s) not set: --baseline, --candidate",
		"agentclash compare gate --baseline b":    "required flag(s) not set: --candidate",
		"agentclash --nope replay get id":         "unknown flag: --nope",
		"agentclash -o":                           "names no subcommand",
	}
	for line, wantErr := range cases {
		err := Check(root, line)
		if err == nil {
			t.Errorf("Check(%q) want error containing %q, got nil", line, wantErr)
			continue
		}
		if !strings.Contains(err.Error(), wantErr) {
			t.Errorf("Check(%q) error %q, want it to contain %q", line, err, wantErr)
		}
	}
}

func TestCheckDoesNotMutateCommandFlags(t *testing.T) {
	root := testTree()
	get, _, err := root.Find([]string{"replay", "get"})
	if err != nil {
		t.Fatal(err)
	}
	if err := Check(root, "agentclash replay get abc --json --limit 7 -o yaml"); err != nil {
		t.Fatal(err)
	}
	if get.LocalNonPersistentFlags().Lookup("json") != nil {
		t.Fatal("Check added inherited flags to the command's local flag set")
	}
	for _, f := range []*pflag.Flag{
		root.PersistentFlags().Lookup("json"),
		root.PersistentFlags().Lookup("output"),
		get.Flags().Lookup("limit"),
	} {
		if f.Changed {
			t.Errorf("Check changed the real --%s flag", f.Name)
		}
	}
	if v := get.Flags().Lookup("limit").Value.String(); v != "50" {
		t.Errorf("real --limit value = %s, want 50", v)
	}
}

func TestFreshValueTypes(t *testing.T) {
	for _, typ := range []string{"bool", "int", "int64", "uint", "float64", "duration", "count", "stringSlice", "stringArray", "string"} {
		if got := freshValue(typ).Type(); got != typ {
			t.Errorf("freshValue(%q).Type() = %q", typ, got)
		}
	}
	if got := freshValue("someCustomType").Type(); got != "string" {
		t.Errorf("unknown type should fall back to string, got %q", got)
	}
}

// FuzzTokenizeRoundTrip checks that quoting any token list and tokenizing
// the result gives the same tokens back.
func FuzzTokenizeRoundTrip(f *testing.F) {
	for _, seed := range []string{"a", "a b", `it's "x"`, "", "\t", `\`, `"'"`} {
		f.Add(seed, "--flag")
	}
	f.Fuzz(func(t *testing.T, a, b string) {
		want := []string{a, b}
		line := quote(a) + " " + quote(b)
		got, err := Tokenize(line)
		if err != nil {
			t.Fatalf("Tokenize(%q) error: %v", line, err)
		}
		if !reflect.DeepEqual(got, want) {
			t.Fatalf("round trip of %q: got %q via %q", want, got, line)
		}
	})
}

// quote wraps s in single quotes, closing and reopening around any single
// quote inside it ('it'"'"'s'), the way a POSIX shell does.
func quote(s string) string {
	return "'" + strings.ReplaceAll(s, "'", `'"'"'`) + "'"
}

// FuzzCheckNeverPanics feeds arbitrary lines to Check.
func FuzzCheckNeverPanics(f *testing.F) {
	for _, seed := range []string{"agentclash replay get x --limit 2", "agentclash run create --name", `agentclash "`, "agentclash -- --", "agentclash replay get -o"} {
		f.Add(seed)
	}
	root := testTree()
	f.Fuzz(func(t *testing.T, line string) {
		_ = Check(root, line)
	})
}

// FuzzExtractCommandsOnlyReturnsAgentclashLines checks every extracted line
// starts with the command name.
func FuzzExtractCommandsOnlyReturnsAgentclashLines(f *testing.F) {
	f.Add("```bash\nagentclash version\n```")
	f.Add("```bash\n$ agentclash run \\\n list\n```")
	f.Fuzz(func(t *testing.T, content string) {
		for _, line := range ExtractCommands(content) {
			if fields := strings.Fields(line); len(fields) == 0 || fields[0] != "agentclash" {
				t.Fatalf("extracted %q", line)
			}
		}
	})
}

// FuzzExtractCommandsFindsEveryChainedCommand builds a shell line of two
// plain commands joined by an operator and checks both are found in order.
func FuzzExtractCommandsFindsEveryChainedCommand(f *testing.F) {
	f.Add("run list", "version", uint8(0))
	f.Add("replay get x", "eval start --pack p", uint8(3))
	ops := []string{" && ", " || ", "; ", " | ", " & "}
	f.Fuzz(func(t *testing.T, a, b string, op uint8) {
		a, b = plainWords(a), plainWords(b)
		first, second := "agentclash "+a, "agentclash "+b
		content := "```bash\n" + first + ops[int(op)%len(ops)] + second + "\n```"
		got := ExtractCommands(content)
		want := []string{strings.TrimSpace(first), strings.TrimSpace(second)}
		if !reflect.DeepEqual(got, want) {
			t.Fatalf("ExtractCommands(%q) = %q, want %q", content, got, want)
		}
	})
}

// FuzzExtractCommandsFindsSubstitutedCommand wraps a plain command in a
// $( ... ) substitution, bare or double-quoted, and checks it is found.
func FuzzExtractCommandsFindsSubstitutedCommand(f *testing.F) {
	f.Add("build create --name x", false)
	f.Add("run list --json", true)
	f.Fuzz(func(t *testing.T, a string, quoted bool) {
		cmd := strings.TrimSpace("agentclash " + plainWords(a))
		line := "ID=$(" + cmd + ")"
		if quoted {
			line = `ID="$(` + cmd + `)"`
		}
		got := ExtractCommands("```bash\n" + line + "\n```")
		if !reflect.DeepEqual(got, []string{cmd}) {
			t.Fatalf("ExtractCommands(%q) = %q, want %q", line, got, []string{cmd})
		}
	})
}

// plainWords keeps only characters that carry no shell meaning, so the
// fuzzed text is a plain command and its words, single-spaced.
func plainWords(s string) string {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '.' || c == ' ' {
			b.WriteByte(c)
		}
	}
	return strings.Join(strings.Fields(b.String()), " ")
}
