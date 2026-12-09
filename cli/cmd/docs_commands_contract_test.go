package cmd

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/agentclash/agentclash/cli/internal/doccheck"
)

// contractCheckedDocs are docs pages whose agentclash commands must parse
// against the real CLI tree. The quickstart is run top to bottom by people
// and coding agents, so a renamed command or flag must fail here first.
var contractCheckedDocs = []string{
	"getting-started/quickstart.mdx",
	"reference/auth-and-config.mdx",
	"guides/ci-cd-agent-gates.mdx",
	"guides/configure-runtime-resources.mdx",
}

func TestDocsCommandsExistInCLI(t *testing.T) {
	for _, rel := range contractCheckedDocs {
		path := filepath.Join("..", "..", "web", "content", "docs", filepath.FromSlash(rel))
		raw, err := os.ReadFile(path)
		if err != nil {
			t.Fatalf("read %s: %v", rel, err)
		}
		lines := doccheck.ExtractCommands(string(raw))
		if len(lines) == 0 {
			t.Fatalf("%s: found no agentclash commands; the extractor or the page changed", rel)
		}
		for _, line := range lines {
			if err := checkBlogCommand(line); err != nil {
				t.Errorf("%s: %q: %v", rel, line, err)
			}
		}
	}
}

// TestQuickstartCoversTheWholeFirstEvalPath pins the order of the
// quickstart: it must take an empty workspace all the way to a scorecard
// on one page, with each step's command present.
func TestQuickstartCoversTheWholeFirstEvalPath(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join("..", "..", "web", "content", "docs", "getting-started", "quickstart.mdx"))
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, line := range doccheck.ExtractCommands(string(raw)) {
		tokens, err := doccheck.Tokenize(line)
		if err != nil {
			t.Fatalf("tokenize %q: %v", line, err)
		}
		found, _, err := rootCmd.Find(tokens[1:])
		if err != nil {
			t.Fatalf("find %q: %v", line, err)
		}
		got = append(got, found.CommandPath())
	}
	steps := []string{
		"agentclash auth login",
		"agentclash auth tokens create",
		"agentclash link",
		"agentclash secret set",
		"agentclash infra provider-account create",
		"agentclash infra runtime-profile create",
		"agentclash build create",
		"agentclash build version create",
		"agentclash build version ready",
		"agentclash deployment create",
		"agentclash challenge-pack catalog use",
		"agentclash challenge-pack publish",
		"agentclash eval start",
		"agentclash eval scorecard",
		"agentclash baseline set",
	}
	next := 0
	for _, cmd := range got {
		if next < len(steps) && cmd == steps[next] {
			next++
		}
	}
	if next != len(steps) {
		t.Fatalf("quickstart is missing %q (or has it out of order); commands found:\n%s", steps[next], strings.Join(got, "\n"))
	}
}
