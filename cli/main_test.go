package main

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"strings"
	"testing"
)

// main calls os.Exit, so the test starts its own binary again and runs main in
// the child process.
func TestMainCleansServerTextInErrors(t *testing.T) {
	if os.Getenv("AGENTCLASH_TEST_RUN_MAIN") == "1" {
		os.Args = append([]string{"agentclash"}, strings.Fields(os.Getenv("AGENTCLASH_TEST_ARGS"))...)
		main()
		return
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusForbidden)
		_, _ = w.Write([]byte(`{"error":{"code":"forbidden","message":"no\u001b[2J access"}}`))
	}))
	defer srv.Close()
	for _, tc := range []struct {
		args, want string
		code       int
	}{
		{"run get r-1", "no[2J access", 77},
		{"run get r-1 --json", `no\u001b[2J access`, 77},                 // The JSON envelope does not change.
		{"ci run --manifest missing\x1b[2J.yaml", "missing[2J.yaml", 10}, // main prints an ExitCodeError separately.
	} {
		child := exec.Command(os.Args[0], "-test.run=^TestMainCleansServerTextInErrors$")
		child.Env = append(os.Environ(), "AGENTCLASH_TEST_RUN_MAIN=1", "AGENTCLASH_TEST_ARGS="+tc.args+" -w ws-1 --api-url "+srv.URL,
			"AGENTCLASH_TOKEN=tok", "XDG_CONFIG_HOME="+t.TempDir(), "HOME="+t.TempDir())
		var stderr strings.Builder
		child.Stderr = &stderr
		err := child.Run()
		var exit *exec.ExitError
		if !errors.As(err, &exit) || exit.ExitCode() != tc.code {
			t.Fatalf("%s: err = %v, want exit %d\n%s", tc.args, err, tc.code, stderr.String())
		}
		if got := stderr.String(); !strings.Contains(got, tc.want) || strings.Contains(got, "\x1b") {
			t.Errorf("%s: stderr = %q, want %q and no escape byte", tc.args, got, tc.want)
		}
	}
}
