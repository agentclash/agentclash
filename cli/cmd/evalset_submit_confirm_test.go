package cmd

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestEvalsetSubmitConfirmation(t *testing.T) {
	const id = "22222222-2222-4222-8222-222222222222"
	const prompt = "Submit 2 combinations as an eval set? [y/N]"
	const deprecated = "Deprecated: agentclash evalset submit without --yes"
	for _, tc := range []struct {
		name       string
		tty        bool
		answer     string
		args       []string
		wantCreate bool
		wantCode   string
		wantStderr string // empty: no prompt and no warning
	}{
		{name: "yes in CI", args: []string{"--yes"}, wantCreate: true},
		{name: "no yes in CI warns and continues", wantCreate: true, wantStderr: deprecated},
		{name: "dry run in CI", args: []string{"--dry-run"}},
		{name: "yes on a terminal", tty: true, answer: "n\n", args: []string{"--yes"}, wantCreate: true},
		{name: "accepted", tty: true, answer: "y\n", wantCreate: true, wantStderr: prompt},
		{name: "declined", tty: true, answer: "n\n", wantCode: "aborted", wantStderr: prompt},
		{name: "end of input after y", tty: true, answer: "y", wantCode: "aborted", wantStderr: prompt},
		{name: "non-interactive flag on a terminal", tty: true, answer: "n\n", args: []string{"--non-interactive"}, wantCreate: true, wantStderr: deprecated},
	} {
		// executeCommand sets --quiet, so these cases also check that --quiet
		// does not hide the prompt or the warning.
		t.Run(tc.name, func(t *testing.T) {
			isolateCLIEnv(t)
			if tc.tty {
				forceInteractiveTTY(t)
			} else {
				t.Setenv("CI", "true")
			}
			stubConfirmAnswer(t, tc.answer)
			created := false
			srv, _ := countingFakeAPI(t, map[string]http.HandlerFunc{
				"POST /v1/eval-sets/expand": jsonHandler(http.StatusOK, map[string]any{"count": 2}),
				"POST /v1/eval-sets": func(w http.ResponseWriter, r *http.Request) {
					created = true
					jsonHandler(http.StatusCreated, map[string]any{"eval_set": map[string]any{"id": id}})(w, r)
				},
			})
			path := filepath.Join(t.TempDir(), "sweep.yaml")
			manifest := "schema: evalset/v1\nname: nightly\npacks: [" + id + "]\nagents: [{deployment: " + id + "}]\nrepeats: 2\n"
			if err := os.WriteFile(path, []byte(manifest), 0o600); err != nil {
				t.Fatal(err)
			}

			stdout, stderr := captureStdout(t), captureStderr(t)
			err := executeCommand(t, append([]string{"evalset", "submit", path, "--json", "-w", "ws-1"}, tc.args...), srv.URL)
			out, errOut := stdout.finish(), stderr.finish()

			if tc.wantCode != "" {
				assertCLIErrorCode(t, err, tc.wantCode)
				assertExitCode(t, err, exitValidationError)
			} else if err != nil || !json.Valid([]byte(out)) {
				t.Fatalf("err = %v, stdout = %q, want success and only JSON", err, out)
			}
			if created != tc.wantCreate {
				t.Errorf("created = %v, want %v", created, tc.wantCreate)
			}
			if tc.wantStderr == "" && (strings.Contains(errOut, "[y/N]") || strings.Contains(errOut, "Deprecated")) ||
				!strings.Contains(errOut, tc.wantStderr) {
				t.Errorf("stderr = %q, want %q", errOut, tc.wantStderr)
			}
		})
	}
}
