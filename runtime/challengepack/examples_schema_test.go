package challengepack_test

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gopkg.in/yaml.v3"

	"github.com/agentclash/agentclash/runtime/challengepack"
)

// checkCanonicalSchema rejects keys that challengepack.Bundle does not define.
// ParseYAML ignores such keys, so a misplaced block passes validation but has
// no effect.
func checkCanonicalSchema(data []byte) error {
	var doc map[string]any
	if err := yaml.Unmarshal(data, &doc); err != nil {
		return err
	}
	// ParseYAML already decodes evaluation_spec strictly, through its JSON tags.
	if version, ok := doc["version"].(map[string]any); ok {
		delete(version, "evaluation_spec")
	}
	encoded, err := yaml.Marshal(doc)
	if err != nil {
		return err
	}
	decoder := yaml.NewDecoder(bytes.NewReader(encoded))
	decoder.KnownFields(true)
	var bundle challengepack.Bundle
	return decoder.Decode(&bundle)
}

func TestExamplePacks_UseCanonicalSchema(t *testing.T) {
	paths, err := filepath.Glob(repoRelative(t, "examples/challenge-packs/*.y*ml"))
	if err != nil {
		t.Fatal(err)
	}
	if len(paths) == 0 {
		t.Fatal("no example packs found")
	}
	for _, path := range paths {
		t.Run(filepath.Base(path), func(t *testing.T) {
			data, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			if err := checkCanonicalSchema(data); err != nil {
				t.Errorf("pack uses keys outside the schema: %v", err)
			}
			bundle, err := challengepack.ParseYAML(data)
			if err != nil {
				t.Fatalf("ParseYAML: %v", err)
			}
			if want := strings.TrimSuffix(filepath.Base(path), ".yaml"); bundle.Pack.Slug != want {
				t.Errorf("pack.slug = %q; want the file name %q", bundle.Pack.Slug, want)
			}
			if bundle.Pack.Description == nil || strings.TrimSpace(*bundle.Pack.Description) == "" {
				t.Error("pack.description is required for example packs")
			}
			if bundle.Version.ExecutionMode == "" {
				t.Error("version.execution_mode is required for example packs")
			}
		})
	}
}

func TestCheckCanonicalSchema_RejectsIgnoredKeys(t *testing.T) {
	for name, tc := range map[string]struct{ doc, want string }{
		"top level":    {"tasks: []", "field tasks not found"},
		"in version":   {"version: {number: 1, tools: {}}", "field tools not found"},
		"in challenge": {"challenges: [{key: a, input_set_keys: [default]}]", "field input_set_keys not found"},
	} {
		t.Run(name, func(t *testing.T) {
			if err := checkCanonicalSchema([]byte(tc.doc)); err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("error = %v; want %q", err, tc.want)
			}
		})
	}
	if err := checkCanonicalSchema([]byte("version: {number: 1, evaluation_spec: {name: a}}\ntools: {custom: []}")); err != nil {
		t.Fatalf("canonical keys rejected: %v", err)
	}
}

func TestExamplePack_DeepResearchAnalyst_ToolsRunOnExec(t *testing.T) {
	data, err := os.ReadFile(repoRelative(t, "examples/challenge-packs/deep-research-analyst.yaml"))
	if err != nil {
		t.Fatal(err)
	}
	bundle, err := challengepack.ParseYAML(data)
	if err != nil {
		t.Fatalf("ParseYAML: %v", err)
	}
	custom, _ := bundle.Tools["custom"].([]any)
	defined := map[string]bool{}
	for _, raw := range custom {
		tool := raw.(map[string]any)
		name := tool["name"].(string)
		defined[name] = true
		implementation := tool["implementation"].(map[string]any)
		if implementation["primitive"] != "exec" {
			t.Errorf("%s: primitive = %v; want exec, the engine's shell primitive", name, implementation["primitive"])
		}
		command, ok := implementation["args"].(map[string]any)["command"].([]any)
		if !ok || len(command) < 3 {
			t.Errorf("%s: exec takes command as a list of arguments", name)
			continue
		}
		if script, _ := command[2].(string); strings.Contains(script, "${") {
			t.Errorf("%s: pass parameters as arguments, not inside the script", name)
		}
	}
	// The instructions tell the agent to use these tools.
	for _, name := range []string{"fetch_and_save", "search_research", "word_frequency", "workspace_overview"} {
		if !defined[name] {
			t.Errorf("tool %s is not defined", name)
		}
		if !strings.Contains(bundle.Challenges[0].Instructions, name) {
			t.Errorf("the instructions do not mention %s", name)
		}
	}
}
