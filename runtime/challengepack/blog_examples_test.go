package challengepack

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestBlogChallengePackExamplesValidate parses every complete challenge-pack
// bundle shown in a blog post's yaml code block, so a schema change that
// breaks a published example fails CI.
func TestBlogChallengePackExamplesValidate(t *testing.T) {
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
		for i, block := range yamlBundleBlocks(string(raw)) {
			checked++
			if _, err := ParseYAML([]byte(block)); err != nil {
				t.Errorf("%s: yaml bundle %d does not validate: %v", filepath.Base(path), i+1, err)
			}
		}
	}
	if checked == 0 {
		t.Fatal("found no challenge-pack bundles in blog posts")
	}
}

// yamlBundleBlocks returns the yaml/yml fenced blocks that hold a whole
// bundle: top-level pack:, version: and challenges: keys.
func yamlBundleBlocks(content string) []string {
	var (
		blocks  []string
		current []string
		inYAML  bool
		inFence bool
	)
	for _, line := range strings.Split(content, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "```") {
			if inFence {
				if inYAML {
					block := strings.Join(current, "\n")
					if isBundle(block) {
						blocks = append(blocks, block)
					}
				}
				inFence, inYAML, current = false, false, nil
				continue
			}
			inFence = true
			lang := strings.TrimSpace(strings.TrimPrefix(trimmed, "```"))
			inYAML = lang == "yaml" || lang == "yml"
			continue
		}
		if inYAML {
			current = append(current, line)
		}
	}
	return blocks
}

func isBundle(block string) bool {
	has := func(key string) bool {
		for _, line := range strings.Split(block, "\n") {
			if strings.HasPrefix(line, key+":") {
				return true
			}
		}
		return false
	}
	return has("pack") && has("version") && has("challenges")
}

func TestYAMLBundleBlocks(t *testing.T) {
	content := strings.Join([]string{
		"```yaml",
		"pack:",
		"  slug: a",
		"version:",
		"  number: 1",
		"challenges: []",
		"```",
		"```yaml",
		"version: 1",
		"trigger: {}",
		"```",
		"```bash",
		"pack:",
		"version:",
		"challenges:",
		"```",
		"```yml",
		"pack: {}",
		"version: {}",
		"challenges: []",
		"```",
		"```yaml",
		"  pack: nested",
		"version: {}",
		"challenges: []",
		"```",
	}, "\n")
	got := yamlBundleBlocks(content)
	if len(got) != 2 {
		t.Fatalf("got %d bundles, want 2: %q", len(got), got)
	}
	if !strings.HasPrefix(got[0], "pack:\n  slug: a") || got[1] != "pack: {}\nversion: {}\nchallenges: []" {
		t.Fatalf("unexpected bundles: %q", got)
	}
}
