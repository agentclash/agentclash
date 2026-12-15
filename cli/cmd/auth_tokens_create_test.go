package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"unicode"
	"unicode/utf8"
)

const testCreatedToken = "clitok_Test-token-placeholder_123"

func tokenCreateFixture(token string) map[string]any {
	return map[string]any{
		"id":         "6f1c2b9e-0000-4000-8000-000000000001",
		"token":      token,
		"name":       "github-actions",
		"created_at": "2026-12-07T00:00:00Z",
	}
}

// recordingTokenCreate answers POST /v1/cli-auth/tokens with body and records
// the decoded request body and its Content-Type.
func recordingTokenCreate(t *testing.T, status int, body any, gotBody *map[string]any, gotType *string) map[string]http.HandlerFunc {
	t.Helper()
	return map[string]http.HandlerFunc{
		"POST /v1/cli-auth/tokens": func(w http.ResponseWriter, r *http.Request) {
			raw, _ := io.ReadAll(r.Body)
			*gotType = r.Header.Get("Content-Type")
			decoded := map[string]any{}
			if err := json.Unmarshal(raw, &decoded); err != nil {
				t.Errorf("request body is not JSON: %q", raw)
			}
			*gotBody = decoded
			jsonHandler(status, body)(w, r)
		},
	}
}

func TestAuthTokensCreatePrintsOnlyTokenOnStdout(t *testing.T) {
	isolateCLIEnv(t)
	var body map[string]any
	var contentType string
	srv, count := countingFakeAPI(t, recordingTokenCreate(t, http.StatusCreated, tokenCreateFixture(testCreatedToken), &body, &contentType))

	stdout := captureStdout(t)
	stderr := captureStderr(t)
	err := executeCommandWithQuiet(t, []string{"auth", "tokens", "create", "--name", "  github-actions  "}, srv.URL, false)
	out := stdout.finish()
	errOut := stderr.finish()
	if err != nil {
		t.Fatalf("auth tokens create: %v", err)
	}
	if count.Load() != 1 {
		t.Fatalf("requests = %d, want 1", count.Load())
	}
	if body["name"] != "github-actions" {
		t.Errorf("request name = %#v, want trimmed \"github-actions\"", body["name"])
	}
	if !strings.HasPrefix(contentType, "application/json") {
		t.Errorf("Content-Type = %q, want application/json", contentType)
	}
	if out != testCreatedToken+"\n" {
		t.Errorf("stdout = %q, want only the token and a newline", out)
	}
	for _, want := range []string{"6f1c2b9e-0000-4000-8000-000000000001", "github-actions", "only time the token is shown"} {
		if !strings.Contains(errOut, want) {
			t.Errorf("stderr does not contain %q:\n%s", want, errOut)
		}
	}
	if strings.Contains(errOut, testCreatedToken) {
		t.Errorf("stderr repeats the raw token:\n%s", errOut)
	}
}

func TestAuthTokensCreateQuietStillPrintsToken(t *testing.T) {
	isolateCLIEnv(t)
	var body map[string]any
	var contentType string
	srv, _ := countingFakeAPI(t, recordingTokenCreate(t, http.StatusCreated, tokenCreateFixture(testCreatedToken), &body, &contentType))

	stdout := captureStdout(t)
	err := executeCommand(t, []string{"auth", "tokens", "create"}, srv.URL)
	out := stdout.finish()
	if err != nil {
		t.Fatalf("auth tokens create: %v", err)
	}
	if out != testCreatedToken+"\n" {
		t.Errorf("stdout = %q, want the token", out)
	}
	name, present := body["name"]
	if !present || name != "" {
		t.Errorf("request body = %#v, want an empty name so the server picks its default", body)
	}
}

func TestAuthTokensCreateJSONIsRaw(t *testing.T) {
	isolateCLIEnv(t)
	fixture := tokenCreateFixture(testCreatedToken)
	fixture["expires_at"] = nil
	var body map[string]any
	var contentType string
	srv, _ := countingFakeAPI(t, recordingTokenCreate(t, http.StatusCreated, fixture, &body, &contentType))

	stdout := captureStdout(t)
	err := executeCommand(t, []string{"auth", "tokens", "create", "--name", "ci", "--json"}, srv.URL)
	out := stdout.finish()
	if err != nil {
		t.Fatalf("auth tokens create --json: %v", err)
	}
	assertJSONEqual(t, out, fixture)
}

func TestAuthTokensCreateRejectsMissingOrMalformedToken(t *testing.T) {
	for name, token := range map[string]any{
		"missing":          nil,
		"empty":            "",
		"not a string":     42,
		"leading space":    " " + testCreatedToken,
		"trailing newline": testCreatedToken + "\n",
		"embedded newline": "clitok_a\nforged",
		"escape sequence":  "clitok_\x1b[31mred",
		"tab":              "clitok_a\tb",
		"delete byte":      "clitok_a\x7fb",
		"inner space":      "clitok_a b",
		"C1 control":       "clitok_\u0089",
		"non-ASCII":        "clitok_é",
	} {
		t.Run(name, func(t *testing.T) {
			isolateCLIEnv(t)
			fixture := tokenCreateFixture("")
			if token == nil {
				delete(fixture, "token")
			} else {
				fixture["token"] = token
			}
			var body map[string]any
			var contentType string
			srv, _ := countingFakeAPI(t, recordingTokenCreate(t, http.StatusCreated, fixture, &body, &contentType))

			for _, args := range [][]string{
				{"auth", "tokens", "create"},
				{"auth", "tokens", "create", "--json"},
			} {
				stdout := captureStdout(t)
				err := executeCommand(t, args, srv.URL)
				out := stdout.finish()
				if err == nil {
					t.Fatalf("%v: want an error for token %q", args, token)
				}
				if out != "" {
					t.Errorf("%v: stdout = %q, want nothing", args, out)
				}
			}
		})
	}
}

// TestAuthTokensCreateFailsWhenTokenCannotBeWritten covers a stdout that
// rejects writes (here a pipe whose reader is closed). The token already
// exists on the server, so the command must fail and name it for revocation.
func TestAuthTokensCreateFailsWhenTokenCannotBeWritten(t *testing.T) {
	isolateCLIEnv(t)
	srv, _ := countingFakeAPI(t, map[string]http.HandlerFunc{
		"POST /v1/cli-auth/tokens": jsonHandler(http.StatusCreated, tokenCreateFixture(testCreatedToken)),
	})
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	_ = r.Close()
	original := os.Stdout
	os.Stdout = w
	defer func() {
		os.Stdout = original
		_ = w.Close()
	}()

	err = executeCommand(t, []string{"auth", "tokens", "create"}, srv.URL)
	if err == nil || !strings.Contains(err.Error(), "6f1c2b9e-0000-4000-8000-000000000001") || !strings.Contains(err.Error(), "revoke") {
		t.Fatalf("error = %v, want a write failure that names the token to revoke", err)
	}
}

// TestAuthTokensCreateOutputTableBeatsSavedJSONConfig pins the documented
// pipeline: --output table prints only the token even when the user config
// says output: json.
func TestAuthTokensCreateOutputTableBeatsSavedJSONConfig(t *testing.T) {
	home := isolateCLIEnv(t)
	dir := filepath.Join(home, ".config", "agentclash")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "config.yaml"), []byte("output: json\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	srv, _ := countingFakeAPI(t, map[string]http.HandlerFunc{
		"POST /v1/cli-auth/tokens": jsonHandler(http.StatusCreated, tokenCreateFixture(testCreatedToken)),
	})

	stdout := captureStdout(t)
	err := executeCommand(t, []string{"auth", "tokens", "create"}, srv.URL)
	out := stdout.finish()
	if err != nil {
		t.Fatalf("auth tokens create: %v", err)
	}
	if !strings.HasPrefix(strings.TrimSpace(out), "{") {
		t.Fatalf("with output: json saved, stdout = %q, want JSON (the config must be in effect for this test to mean anything)", out)
	}

	stdout = captureStdout(t)
	err = executeCommand(t, []string{"auth", "tokens", "create", "--output", "table"}, srv.URL)
	out = stdout.finish()
	if err != nil {
		t.Fatalf("auth tokens create --output table: %v", err)
	}
	if out != testCreatedToken+"\n" {
		t.Fatalf("stdout = %q, want only the token", out)
	}
}

func TestAuthTokensCreateMissingTokenSaysSo(t *testing.T) {
	isolateCLIEnv(t)
	fixture := tokenCreateFixture("")
	delete(fixture, "token")
	srv, _ := countingFakeAPI(t, map[string]http.HandlerFunc{
		"POST /v1/cli-auth/tokens": jsonHandler(http.StatusCreated, fixture),
	})
	err := executeCommand(t, []string{"auth", "tokens", "create"}, srv.URL)
	if err == nil || !strings.Contains(err.Error(), "did not include a token") {
		t.Fatalf("error = %v, want it to say the response had no token", err)
	}
}

func TestIsPrintableASCIIToken(t *testing.T) {
	for token, want := range map[string]bool{
		testCreatedToken: true,
		"!":              true,
		"~":              true,
		"!~":             true,
		"":               false,
		" ":              false,
		"a\x20":          false,
		"\x7f":           false,
		"a\x80":          false,
		"\x00":           false,
	} {
		if got := isPrintableASCIIToken(token); got != want {
			t.Errorf("isPrintableASCIIToken(%q) = %v, want %v", token, got, want)
		}
	}
}

func TestAuthTokensCreateMalformedTokenErrorNamesTokenID(t *testing.T) {
	isolateCLIEnv(t)
	var body map[string]any
	var contentType string
	srv, _ := countingFakeAPI(t, recordingTokenCreate(t, http.StatusCreated, tokenCreateFixture(" bad"), &body, &contentType))

	err := executeCommand(t, []string{"auth", "tokens", "create"}, srv.URL)
	if err == nil || !strings.Contains(err.Error(), "6f1c2b9e-0000-4000-8000-000000000001") {
		t.Fatalf("error = %v, want it to name the token ID to revoke", err)
	}
}

func TestAuthTokensCreateAPIErrorPrintsNothing(t *testing.T) {
	isolateCLIEnv(t)
	srv, _ := countingFakeAPI(t, map[string]http.HandlerFunc{
		"POST /v1/cli-auth/tokens": jsonHandler(http.StatusUnauthorized, map[string]any{
			"error": map[string]any{"code": "unauthorized", "message": "authentication required"},
		}),
	})

	stdout := captureStdout(t)
	err := executeCommand(t, []string{"auth", "tokens", "create", "--name", "ci"}, srv.URL)
	out := stdout.finish()
	if err == nil || !strings.Contains(err.Error(), "authentication required") {
		t.Fatalf("error = %v, want the API error", err)
	}
	if out != "" {
		t.Errorf("stdout = %q, want nothing", out)
	}
}

// FuzzAuthTokensCreatePrintsExactTokenOrNothing feeds arbitrary token
// values from the server. The command must either print the token exactly,
// alone on stdout, or fail and print nothing: never an altered token.
func FuzzAuthTokensCreatePrintsExactTokenOrNothing(f *testing.F) {
	for _, seed := range []string{testCreatedToken, "", " x", "x\n", "a\x1bb", "clitok_é", "a\tb", "\x7f"} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, token string) {
		if !utf8.ValidString(token) {
			t.Skip("JSON encoding replaces invalid UTF-8")
		}
		isolateCLIEnv(t)
		srv, _ := countingFakeAPI(t, map[string]http.HandlerFunc{
			"POST /v1/cli-auth/tokens": jsonHandler(http.StatusCreated, tokenCreateFixture(token)),
		})
		stdout := captureStdout(t)
		err := executeCommand(t, []string{"auth", "tokens", "create"}, srv.URL)
		out := stdout.finish()
		if err != nil {
			if out != "" {
				t.Fatalf("token %q: failed but printed %q", token, out)
			}
			return
		}
		if out != token+"\n" {
			t.Fatalf("token %q: stdout = %q, want the exact token", token, out)
		}
		if token == "" || strings.ContainsFunc(token, func(r rune) bool { return r > unicode.MaxASCII || unicode.IsSpace(r) || unicode.IsControl(r) }) {
			t.Fatalf("token %q was accepted but is empty or has whitespace, control or non-ASCII characters", token)
		}
	})
}

func TestAuthTokensCreateRejectsPositionalArgs(t *testing.T) {
	isolateCLIEnv(t)
	srv, count := countingFakeAPI(t, map[string]http.HandlerFunc{})
	if err := executeCommand(t, []string{"auth", "tokens", "create", "ci"}, srv.URL); err == nil {
		t.Fatal("want an error for a positional argument")
	}
	if count.Load() != 0 {
		t.Fatalf("requests = %d, want 0", count.Load())
	}
}
