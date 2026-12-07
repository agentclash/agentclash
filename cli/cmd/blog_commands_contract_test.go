package cmd

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/agentclash/agentclash/cli/internal/doccheck"
)

// TestBlogCommandsExistInCLI fails when a published blog post shows an
// agentclash command, flag or argument count the CLI does not accept.
func TestBlogCommandsExistInCLI(t *testing.T) {
	dir := filepath.Join("..", "..", "web", "content", "blog")
	paths, err := filepath.Glob(filepath.Join(dir, "*.mdx"))
	if err != nil {
		t.Fatal(err)
	}
	if len(paths) == 0 {
		t.Skipf("no blog posts found under %s", dir)
	}

	checked := 0
	for _, path := range paths {
		raw, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		for _, line := range doccheck.ExtractCommands(string(raw)) {
			checked++
			if err := doccheck.Check(rootCmd, line); err != nil {
				t.Errorf("%s: %q: %v", filepath.Base(path), line, err)
			}
		}
	}
	if checked == 0 {
		t.Fatal("found no agentclash commands in blog posts; the extractor may be broken")
	}
	t.Logf("checked %d commands in %d posts", checked, len(paths))
}

func TestBlogCommandsContractCatchesInventedCommands(t *testing.T) {
	for _, line := range []string{
		"agentclash replay rewind <run-id>",
		"agentclash eval start --repeat 5",
		"agentclash replay get",
	} {
		if err := doccheck.Check(rootCmd, line); err == nil {
			t.Errorf("Check(%q) accepted a command the CLI does not have", line)
		}
	}
	if err := doccheck.Check(rootCmd, strings.TrimSpace("agentclash replay get <run-agent-id> --limit 50")); err != nil {
		t.Errorf("real command rejected: %v", err)
	}
}
