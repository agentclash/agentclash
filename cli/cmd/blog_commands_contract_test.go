package cmd

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"

	"github.com/agentclash/agentclash/cli/internal/doccheck"
)

// TestBlogCommandsExistInCLI fails when a published blog post shows an
// agentclash command, flag, flag value or argument count the CLI does not
// accept, or a flag combination a command rejects at run time.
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
			if err := checkBlogCommand(line); err != nil {
				t.Errorf("%s: %q: %v", filepath.Base(path), line, err)
			}
		}
	}
	if checked == 0 {
		t.Fatal("found no agentclash commands in blog posts; the extractor may be broken")
	}
	t.Logf("checked %d commands in %d posts", checked, len(paths))
}

func checkBlogCommand(line string) error {
	if err := doccheck.Check(rootCmd, line); err != nil {
		return err
	}
	return evalStartRepetitionConflict(line)
}

// evalStartRepetitionConflict mirrors the flag combinations that `eval start`
// rejects inside RunE when --repetitions is 2 or more (see eval.go and
// buildEvalSessionBody). doccheck.Check cannot see rules enforced in RunE.
func evalStartRepetitionConflict(line string) error {
	tokens, err := doccheck.Tokenize(line)
	if err != nil {
		return err
	}
	if len(tokens) < 3 || tokens[1] != "eval" || tokens[2] != "start" {
		return nil
	}
	repetitions := 1
	var used []string
	for i := 3; i < len(tokens); i++ {
		name, value, hasValue := strings.Cut(tokens[i], "=")
		if !hasValue && i+1 < len(tokens) && !strings.HasPrefix(tokens[i+1], "-") {
			value = tokens[i+1]
		}
		switch name {
		case "--repetitions":
			if n, err := strconv.Atoi(value); err == nil {
				repetitions = n
			}
		case "--follow", "--suite", "--case", "--peer-standings", "--peer-standings-cadence":
			used = append(used, name)
		case "--scope":
			if value == "suite_only" {
				used = append(used, "--scope suite_only")
			}
		}
	}
	if repetitions >= 2 && len(used) > 0 {
		return fmt.Errorf("eval start rejects %s with --repetitions >= 2", strings.Join(used, ", "))
	}
	return nil
}

func TestBlogCommandsContractCatchesInventedCommands(t *testing.T) {
	for _, line := range []string{
		"agentclash replay rewind <run-id>",
		"agentclash eval start --repeat 5",
		"agentclash replay get",
		"agentclash replay get <id> --limit banana",
		"agentclash eval start --pack p --deployment d --repetitions 5 --follow",
		"agentclash eval start --repetitions=3 --suite s",
		"agentclash eval start --repetitions 2 --case c",
		"agentclash eval start --repetitions 2 --scope suite_only",
		"agentclash eval start --repetitions 2 --scope=suite_only",
		"agentclash eval start --repetitions 4 --peer-standings",
		"agentclash eval start --peer-standings-cadence 3 --repetitions 2",
	} {
		if err := checkBlogCommand(line); err == nil {
			t.Errorf("checkBlogCommand(%q) accepted a command the CLI rejects", line)
		}
	}
	for _, line := range []string{
		"agentclash replay get <run-agent-id> --limit 50",
		"agentclash eval start --pack p --deployment d --follow",
		"agentclash eval start --pack p --deployment d --repetitions 1 --follow",
		"agentclash eval start --pack p --deployment d --repetitions 5",
		"agentclash eval start --pack p --repetitions 5 --scope full",
		"agentclash eval start --pack p --suite s --scope suite_only --follow",
		"agentclash run list",
	} {
		if err := checkBlogCommand(line); err != nil {
			t.Errorf("checkBlogCommand(%q) rejected a real command: %v", line, err)
		}
	}
}
