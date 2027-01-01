package challengepack_test

import (
	"os"
	"regexp"
	"strings"
	"testing"

	"github.com/agentclash/agentclash/runtime/challengepack"
)

func readExample(t *testing.T, path string) string {
	t.Helper()
	data, err := os.ReadFile(repoRelative(t, "examples/"+path))
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func TestArchitectExample_MatchesReadme(t *testing.T) {
	const pack = "architect-valid-yaml-first-pass.yaml"
	if _, err := challengepack.ParseYAML([]byte(readExample(t, "architect/"+pack))); err != nil {
		t.Fatalf("ParseYAML: %v", err)
	}
	if want := "agentclash challenge-pack validate examples/architect/" + pack; !strings.Contains(readExample(t, "architect/README.md"), want) {
		t.Errorf("README does not show %q", want)
	}
}

// The README lists each setting of the script with its default.
func TestAgentVaultCampaign_ReadmeListsSettings(t *testing.T) {
	script := readExample(t, "security-campaigns/agent-vault.sh")
	readme := readExample(t, "security-campaigns/README.md")

	settings := regexp.MustCompile(`(?m)^([A-Z_]+)=\$\{([A-Z_]+):-(.*)\}$`).FindAllStringSubmatch(script, -1)
	rows := regexp.MustCompile("(?m)^\\| `([A-Z_]+)` \\| (.+) \\|$").FindAllStringSubmatch(readme, -1)
	if len(settings) == 0 || len(settings) != len(rows) {
		t.Fatalf("the script has %d settings and the README lists %d", len(settings), len(rows))
	}
	fallback := regexp.MustCompile(`^\$\{([A-Z_]+):-(.*)\}$`)
	for i, setting := range settings {
		name, value := setting[1], setting[3]
		if rows[i][1] != name {
			t.Errorf("README row %d is %s; want %s", i+1, rows[i][1], name)
			continue
		}
		defaults := []string{value}
		if nested := fallback.FindStringSubmatch(value); nested != nil {
			defaults = nested[1:]
		}
		for _, want := range defaults {
			if want != "" && !strings.Contains(rows[i][2], "`"+want+"`") {
				t.Errorf("README default for %s is %s; want `%s`", name, rows[i][2], want)
			}
		}
	}
}
