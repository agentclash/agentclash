package doccheck

import (
	"reflect"
	"strings"
	"testing"

	"github.com/spf13/cobra"
)

func noop(*cobra.Command, []string) error { return nil }

// testTree builds: agentclash {replay {get <id>}, run {create, list (alias ls)}, version}
// with a persistent --json bool and -o/--output string on the root.
func testTree() *cobra.Command {
	root := &cobra.Command{Use: "agentclash"}
	root.PersistentFlags().Bool("json", false, "")
	root.PersistentFlags().StringP("output", "o", "", "")
	root.PersistentFlags().BoolP("quiet", "q", false, "")

	replay := &cobra.Command{Use: "replay"}
	get := &cobra.Command{Use: "get <id>", Args: cobra.ExactArgs(1), RunE: noop}
	get.Flags().Int("limit", 50, "")
	get.Flags().Bool("follow", false, "")
	replay.AddCommand(get)

	run := &cobra.Command{Use: "run"}
	create := &cobra.Command{Use: "create", Args: cobra.NoArgs, RunE: noop}
	create.Flags().StringSlice("deployments", nil, "")
	create.Flags().String("name", "", "")
	list := &cobra.Command{Use: "list", Aliases: []string{"ls"}, RunE: noop}
	run.AddCommand(create, list)

	version := &cobra.Command{Use: "version", RunE: noop}
	root.AddCommand(replay, run, version)
	return root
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
	} {
		if err := Check(root, line); err != nil {
			t.Errorf("Check(%q) unexpected error: %v", line, err)
		}
	}
}

func TestCheckRejects(t *testing.T) {
	root := testTree()
	cases := map[string]string{
		"agentclash":                            "names no subcommand",
		"agentclash nope":                       "names no subcommand",
		"other version":                         "does not start with",
		"":                                      "does not start with",
		"agentclash replay":                     "command group",
		"agentclash replay nope":                "command group",
		"agentclash replay get":                 "accepts 1 arg",
		"agentclash replay get a b":             "accepts 1 arg",
		"agentclash replay get abc --nope":      "has no flag --nope",
		"agentclash replay get abc -z":          "has no flag -z",
		"agentclash replay get abc -lo":         "unsupported short flag",
		"agentclash replay get abc --limit":     "needs a value",
		"agentclash replay get abc -o":          "needs a value",
		"agentclash run create extra":           "unknown command",
		"agentclash run create --deployments":   "needs a value",
		"agentclash run create --name \"broken": "unterminated quote",
		"agentclash run create --limit 3":       "has no flag --limit",
		"agentclash version --deployments a":    "has no flag --deployments",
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
	if err := Check(root, "agentclash replay get abc --json"); err != nil {
		t.Fatal(err)
	}
	if get.LocalNonPersistentFlags().Lookup("json") != nil {
		t.Fatal("Check added inherited flags to the command's local flag set")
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
			if line != "agentclash" && !strings.HasPrefix(line, "agentclash ") {
				t.Fatalf("extracted %q", line)
			}
		}
	})
}
