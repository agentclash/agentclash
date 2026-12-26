package challengepack_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/agentclash/agentclash/runtime/challengepack"
	"github.com/agentclash/agentclash/runtime/scoring"
)

// The README tells people to validate and copy these packs, so each file must
// parse with the same code that `agentclash challenge-pack validate` reaches.
func TestExamplePacks_AllLoadAndValidate(t *testing.T) {
	paths, err := filepath.Glob(repoRelative(t, "examples/challenge-packs/*.yaml"))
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
			if _, err := challengepack.ParseYAML(data); err != nil {
				t.Fatalf("ParseYAML: %v", err)
			}
		})
	}
}

func TestExamplePack_CLISmokeRuff_ScoresRuffOutput(t *testing.T) {
	data, err := os.ReadFile(repoRelative(t, "examples/challenge-packs/cli-smoke-ruff.yaml"))
	if err != nil {
		t.Fatal(err)
	}
	bundle, err := challengepack.ParseYAML(data)
	if err != nil {
		t.Fatalf("ParseYAML: %v", err)
	}
	if bundle.Version.Sandbox == nil || !bundle.Version.Sandbox.NetworkAccess {
		t.Fatal("the pack downloads the Ruff installer, so it needs sandbox.network_access")
	}
	if allowShell, _ := bundle.Version.ToolPolicy["allow_shell"].(bool); !allowShell {
		t.Fatal("the pack runs shell commands, so it needs tool_policy.allow_shell")
	}
	instructions := bundle.Challenges[0].Instructions
	if strings.Contains(instructions, "F401") {
		t.Fatal("the instructions must not contain the expected finding")
	}
	// The worker stages payload.workspace_files into the sandbox before the run.
	payload, err := json.Marshal(bundle.InputSets[0].Cases[0].Payload)
	if err != nil {
		t.Fatal(err)
	}
	var staged struct {
		WorkspaceFiles []struct{ Path, Content string } `json:"workspace_files"`
	}
	if err := json.Unmarshal(payload, &staged); err != nil {
		t.Fatal(err)
	}
	if len(staged.WorkspaceFiles) != 1 || staged.WorkspaceFiles[0].Content != "import os,sys\nx=1+2\nprint(x)\n" {
		t.Fatalf("workspace_files = %+v; want the one sample file", staged.WorkspaceFiles)
	}
	if !strings.Contains(instructions, staged.WorkspaceFiles[0].Path) {
		t.Fatalf("instructions do not name the staged file %q", staged.WorkspaceFiles[0].Path)
	}

	for name, tc := range map[string]struct {
		output string
		want   bool
	}{
		"lint output":       {"sample.py:1:8: F401 [*] `os` imported but unused\nFound 2 errors.", true},
		"installed, no run": {"ruff installed successfully", false},
		"nothing found":     {"All checks passed!", false},
	} {
		t.Run(name, func(t *testing.T) {
			event, err := json.Marshal(map[string]string{"final_output": tc.output})
			if err != nil {
				t.Fatal(err)
			}
			got, err := scoring.EvaluateRunAgent(scoring.EvaluationInput{
				RunAgentID:       uuid.New(),
				EvaluationSpecID: uuid.New(),
				Events: []scoring.Event{
					{Type: "system.run.completed", OccurredAt: time.Unix(1, 0), Payload: event},
				},
			}, bundle.Version.EvaluationSpec)
			if err != nil {
				t.Fatalf("EvaluateRunAgent: %v", err)
			}
			if len(got.MetricResults) != 1 || got.MetricResults[0].State != scoring.OutputStateAvailable {
				t.Fatalf("metrics = %+v; want one collected metric", got.MetricResults)
			}
			if got.Passed == nil || *got.Passed != tc.want {
				t.Fatalf("passed = %v; want %v (validators: %+v)", got.Passed, tc.want, got.ValidatorResults)
			}
		})
	}
}
