package cmd

import (
	"bytes"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/agentclash/agentclash/cli/internal/output"
)

func renderReplaySteps(t *testing.T, args []string, steps []map[string]any) string {
	t.Helper()
	srv := fakeAPI(t, map[string]http.HandlerFunc{
		"GET /v1/replays/agent-1": jsonHandler(http.StatusOK, map[string]any{
			"state":            "ready",
			"run_agent_status": "completed",
			"steps":            steps,
		}),
	})
	defer srv.Close()
	stdout := captureStdout(t)
	t.Setenv("AGENTCLASH_TOKEN", "test-tok")
	if err := executeCommand(t, args, srv.URL); err != nil {
		t.Fatalf("%v error: %v", args, err)
	}
	return stdout.finish()
}

// The replay API sends each step's type and headline under "type" and
// "headline" (runAgentReplayStepDocument in the backend). Both replay
// commands must show them.
func TestReplayCommandsRenderCurrentStepKeys(t *testing.T) {
	steps := []map[string]any{
		{"type": "model_call", "status": "completed", "headline": "Model call completed"},
		{"type": "tool_call", "status": "failed", "headline": "Tool read_file failed"},
	}
	for _, args := range [][]string{{"replay", "get", "agent-1"}, {"run", "replay", "agent-1"}} {
		out := renderReplaySteps(t, args, steps)
		for _, want := range []string{"model_call", "Model call completed", "tool_call", "Tool read_file failed", "(2 steps)"} {
			if !strings.Contains(out, want) {
				t.Fatalf("%v output missing %q\n---\n%s", args, want, out)
			}
		}
	}
}

func TestReplayGetPrefersCurrentKeysOverLegacyKeys(t *testing.T) {
	out := renderReplaySteps(t, []string{"replay", "get", "agent-1"}, []map[string]any{
		{"type": "tool_call", "step_type": "legacy_type", "headline": "Current headline", "summary": "Legacy summary"},
	})
	if !strings.Contains(out, "tool_call") || !strings.Contains(out, "Current headline") {
		t.Fatalf("output missing current keys\n---\n%s", out)
	}
	if strings.Contains(out, "legacy_type") || strings.Contains(out, "Legacy summary") {
		t.Fatalf("output used legacy keys over current ones\n---\n%s", out)
	}
}

func TestReplayGetTruncatesLongHeadlineAndStripsControlCharacters(t *testing.T) {
	long := strings.Repeat("é", 120)
	out := renderReplaySteps(t, []string{"replay", "get", "agent-1"}, []map[string]any{
		{"type": "model\x1b[31m_call", "headline": long},
	})
	if strings.Contains(out, "\x1b[31m") {
		t.Fatalf("output kept a terminal escape from the step type\n---\n%q", out)
	}
	if strings.Contains(out, long) || !strings.Contains(out, strings.Repeat("é", 77)+"...") {
		t.Fatalf("headline was not truncated to 80 runes\n---\n%s", out)
	}
}

// Fails when the backend renames the step fields again, so the CLI renderer
// cannot drift silently a second time.
func TestReplayStepKeysMatchBackendStepDocument(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join("..", "..", "backend", "internal", "repository", "run_agent_replay_builder.go"))
	if err != nil {
		t.Fatalf("read backend replay builder: %v", err)
	}
	body := regexp.MustCompile(`(?s)type runAgentReplayStepDocument struct \{(.*?)\n\}`).FindSubmatch(raw)
	if body == nil {
		t.Fatal("runAgentReplayStepDocument not found in backend replay builder")
	}
	for _, field := range []string{"Type +string +`json:\"type\"`", "Headline +string +`json:\"headline\"`"} {
		if !regexp.MustCompile(field).Match(body[1]) {
			t.Fatalf("backend step document has no field matching %s; update executeReplayGet to the new key", field)
		}
	}
}

func TestReplayTriagePrefersCurrentStepKeys(t *testing.T) {
	var out, errBuf bytes.Buffer
	f := output.NewFormatter(output.FormatTable, false, false)
	f.SetWriters(&out, &errBuf)
	renderReplayTriageSteps(&RunContext{Output: f}, map[string]any{"steps": []any{
		map[string]any{"type": "tool_call", "step_type": "legacy_type", "headline": "Current headline", "summary": "Legacy summary"},
		map[string]any{"step_type": "model_call", "summary": "Old server step"},
	}})
	text := out.String()
	for _, want := range []string{"tool_call", "Current headline", "model_call", "Old server step"} {
		if !strings.Contains(text, want) {
			t.Fatalf("triage output missing %q\n---\n%s", want, text)
		}
	}
	if strings.Contains(text, "legacy_type") || strings.Contains(text, "Legacy summary") {
		t.Fatalf("triage used legacy keys over current ones\n---\n%s", text)
	}
}
