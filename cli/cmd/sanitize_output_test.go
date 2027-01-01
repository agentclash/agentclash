package cmd

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestValidateKeepsEachServerErrorOnOneLine(t *testing.T) {
	t.Setenv("AGENTCLASH_TOKEN", "test-tok")
	invalid := jsonHandler(http.StatusOK, map[string]any{"valid": false, "errors": []any{"bad\x1b[2J\nerror: forged"}})
	srv := fakeAPI(t, map[string]http.HandlerFunc{
		"POST /v1/agent-build-versions/v-1/validate":        invalid,
		"POST /v1/workspaces/ws-1/challenge-packs/validate": invalid,
	})
	defer srv.Close()
	pack := filepath.Join(t.TempDir(), "pack.yaml")
	if err := os.WriteFile(pack, []byte("x: 1\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	for _, args := range [][]string{
		{"build", "version", "validate", "v-1", "-w", "ws-1"},
		{"challenge-pack", "validate", pack, "-w", "ws-1"},
	} {
		stderr := captureStderr(t)
		_ = executeCommand(t, args, srv.URL) // Only challenge-pack returns an error.
		if got := stderr.finish(); !strings.Contains(got, "  - bad[2J error: forged\n") {
			t.Errorf("%v: stderr = %q", args[:2], got)
		}
	}
}

func TestDoctorKeepsServerErrorOnOneLine(t *testing.T) {
	t.Setenv("AGENTCLASH_TOKEN", "test-tok")
	srv := fakeAPI(t, map[string]http.HandlerFunc{
		"GET /v1/auth/session": jsonHandler(http.StatusForbidden, map[string]any{
			"error": map[string]any{"code": "forbidden", "message": "no\x1b[2J\nReady forged"},
		}),
	})
	defer srv.Close()
	stdout := captureStdout(t)
	_ = executeCommand(t, []string{"doctor", "-w", "ws-1"}, srv.URL)
	if got := stdout.finish(); !strings.Contains(got, "no[2J Ready forged") {
		t.Errorf("stdout = %q", got)
	}
}
