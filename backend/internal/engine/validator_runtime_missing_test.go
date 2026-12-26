package engine

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os/exec"
	"slices"
	"strings"
	"testing"

	"github.com/agentclash/agentclash/runtime/provider"
	"github.com/agentclash/agentclash/runtime/runner"
	"github.com/agentclash/agentclash/runtime/sandbox"
	"github.com/agentclash/agentclash/runtime/scoring"
)

// localShellSession runs commands in the real local shell, so the tests check
// real shell parsing and exit codes.
type localShellSession struct {
	fakeSandboxSession
	execs int
}

func (s *localShellSession) Exec(ctx context.Context, request sandbox.ExecRequest) (sandbox.ExecResult, error) {
	s.execs++
	var stdout, stderr bytes.Buffer
	cmd := exec.CommandContext(ctx, request.Command[0], request.Command[1:]...)
	cmd.Stdout, cmd.Stderr = &stdout, &stderr
	err := cmd.Run()
	var exitErr *exec.ExitError
	if err != nil && !errors.As(err, &exitErr) {
		return sandbox.ExecResult{}, err
	}
	return sandbox.ExecResult{ExitCode: cmd.ProcessState.ExitCode(), Stdout: stdout.String(), Stderr: stderr.String()}, nil
}

func codeExecutionContext(t testing.TB, testCommand string) runner.ExecutionContext {
	t.Helper()
	command, err := json.Marshal(testCommand)
	if err != nil {
		t.Fatal(err)
	}
	executionContext := nativeExecutionContext()
	executionContext.ChallengePackVersion.Manifest = []byte(`{
		"tool_policy": {"allowed_tool_kinds": ["file", "shell"], "allow_shell": true},
		"evaluation_spec": {
			"name": "code-exec",
			"version_number": 1,
			"judge_mode": "deterministic",
			"validators": [{"key": "tests_pass", "type": "code_execution", "target": "file:generated_code",
				"config": {"test_command": ` + string(command) + `, "scoring": "all_or_nothing"}}],
			"post_execution_checks": [{"key": "generated_code", "type": "file_capture", "path": "/workspace/app.py"}],
			"scorecard": {"dimensions": ["correctness"]}
		}
	}`)
	return executionContext
}

func codeExecutionResult(t testing.TB, results []PostExecutionVerificationResult) scoring.CodeExecutionResult {
	t.Helper()
	for _, result := range results {
		if result.Type == string(scoring.ValidatorTypeCodeExecution) {
			var decoded scoring.CodeExecutionResult
			if err := json.Unmarshal(result.Payload, &decoded); err != nil {
				t.Fatal(err)
			}
			return decoded
		}
	}
	t.Fatal("no code execution result")
	return scoring.CodeExecutionResult{}
}

func TestMissingCommand_RealShell(t *testing.T) {
	tests := []struct {
		name    string
		command string
		want    string
	}{
		{"missing command", "no-such-a -q tests/", "no-such-a"},
		{"after cd", "cd / && no-such-a -q", "no-such-a"},
		{"with a variable", "LANG=C no-such-a", "no-such-a"},
		{"with stderr redirected", "no-such-a 2>&1", "no-such-a"},
		{"last command decides", "no-such-a; no-such-b", "no-such-b"},
		{"last command in a pipe decides", "no-such-a | no-such-b", "no-such-b"},
		{"first missing command in a chain", "true && no-such-a && no-such-b", "no-such-a"},
		{"continued line", "true && \\\n  no-such-a", "no-such-a"},
		{"chain over two lines", "true &&\nno-such-a\n", "no-such-a"},
		{"trailing separator", "no-such-a;", "no-such-a"},

		{"missing command in the background", "no-such-a &", ""},
		{"command exists and the check fails", "false", ""},
		{"later command succeeds", "no-such-a; true", ""},
		{"code under test exits 127", "sh -c 'exit 127'", ""},
		{"code under test exits 127 after a missing command", "no-such-a; sh -c 'exit 127'", ""},
		{"code under test exits 127 and names a missing command", `sh -c "echo no-such-a: not found; exit 127" no-such-a`, ""},
		{"nested script misses a command", `sh -c "true && no-such-a"`, ""},
		{"missing fallback after a failed check", "false || no-such-a", ""},
		{"missing fallback after an early exit", "false && exit 0; no-such-a", ""},
		{"missing fallback after an if", "if false; then exit 0; fi; no-such-a", ""},
		{"missing path", "./no-such-a.sh", ""},
		{"redirection before the command", ">/dev/null sh -c 'exit 127'", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			session := &localShellSession{}
			executionContext := codeExecutionContext(t, tt.command)
			missing := findMissingCommandsBeforeAgent(context.Background(), session, executionContext)
			result := codeExecutionResult(t, collectPostExecutionVerification(context.Background(), session, executionContext, missing))
			if result.MissingCommand != tt.want {
				t.Fatalf("missing_command = %q, want %q (exit %d, stderr %q)", result.MissingCommand, tt.want, *result.ExitCode, result.Stderr)
			}
			if tt.want != "" && *result.ExitCode != 127 {
				t.Fatalf("exit code = %d, want 127", *result.ExitCode)
			}
		})
	}
}

func TestRequiredCommands(t *testing.T) {
	tests := []struct {
		command string
		want    []string
	}{
		{"cd app && npm ci && npm test", []string{"cd", "npm", "npm"}},
		{"cd app; npm test", []string{"npm"}},
		{"cd app & npm test", []string{"npm"}},
		{"cd app\nnpm test", []string{"npm"}},
		{"PYTHONPATH=. A=1 pytest", []string{"pytest"}},
		{`python3 -c "a; b" && 'c d'; g++ x.cc`, []string{"g++"}},
		{`python3 -c "a && b"`, []string{"python3"}},
		{`python3 a\;b`, []string{"python3"}},
		{`python3 'a\' && pytest`, []string{"python3", "pytest"}},
		{`"pytest" -q`, []string{"pytest"}},
		{"pytest &> log", []string{"pytest"}},
		{"pytest >& log", []string{"pytest"}},
		{"./setup.sh && pytest", []string{"pytest"}},
		{"$RUNNER -q", nil},
		{"-q", nil},
		{"PATH=/opt/bin pytest", nil},
		{"export PATH=/opt/bin; pytest", nil},
		{"python3 -c 'a; b'", []string{"python3"}},
		{"pytest\\", []string{"pytest"}},
		{"(cd app; pytest -q)", nil},
		{`python3 -c "f(1) # x || y << 2"; rspec 'a(b)'`, []string{"rspec"}},
		{`python3 -c "f(1) # x || y << 2"`, []string{"python3"}},
		{"pytest `x`", nil},
		{`pytest "$(x "a; b c")"`, nil},
		{"pytest # x", nil},
		{"cat <<EOF\npytest\nEOF", nil},
		{"pytest || report", nil},
		{". venv/bin/activate && pytest", nil},
		{"source venv/bin/activate && pytest", nil},
		{"eval x; pytest", nil},
		{"alias pytest=x; pytest", nil},
		{"exec x; pytest", nil},
		{"while x; do y; done; pytest", nil},
		{"until x; do y; done; pytest", nil},
		{"for x in y; do z; done; pytest", nil},
		{"case x in y", nil},
		{"! pytest | report", nil},
		{"", nil},
	}
	for _, tt := range tests {
		if got := requiredCommands(tt.command); !slices.Equal(got, tt.want) {
			t.Errorf("requiredCommands(%q) = %q, want %q", tt.command, got, tt.want)
		}
	}
}

func TestProbeMissingCommands(t *testing.T) {
	session := &localShellSession{}
	if got := probeMissingCommands(context.Background(), session, []string{"no-such-a", "sh", "no-such-b"}); !slices.Equal(got, []string{"no-such-a", "no-such-b"}) {
		t.Fatalf("missing = %q", got)
	}
	if got := probeMissingCommands(context.Background(), session, nil); got != nil || session.execs != 1 {
		t.Fatalf("missing = %q after %d lookups, want no lookup without names", got, session.execs)
	}

	// Output of a shell profile is not a result, and a failed lookup proves nothing.
	for _, tt := range []struct {
		session fakeSandboxSession
		want    []string
	}{
		{fakeSandboxSession{execResult: sandbox.ExecResult{Stdout: "welcome\npytest\n"}}, []string{"pytest"}},
		{fakeSandboxSession{execResult: sandbox.ExecResult{ExitCode: 1, Stdout: "pytest\n"}}, nil},
		{fakeSandboxSession{execResult: sandbox.ExecResult{Stdout: "pytest\n"}, execErr: errors.New("sandbox is gone")}, nil},
	} {
		if got := probeMissingCommands(context.Background(), &tt.session, []string{"pytest"}); !slices.Equal(got, tt.want) {
			t.Fatalf("missing = %q, want %q", got, tt.want)
		}
	}
}

type verificationObserver struct {
	NoopObserver
	results []PostExecutionVerificationResult
}

func (o *verificationObserver) OnPostExecutionVerification(_ context.Context, results []PostExecutionVerificationResult) error {
	o.results = results
	return nil
}

// The agent must not be able to turn its own failure into a missing runtime.
func TestMissingCommand_UsesTheSandboxStateBeforeTheAgent(t *testing.T) {
	entryPoints := map[string]func(NativeExecutor, runner.ExecutionContext) error{
		"execute": func(executor NativeExecutor, executionContext runner.ExecutionContext) error {
			_, err := executor.Execute(context.Background(), executionContext)
			return err
		},
		"conversation": func(executor NativeExecutor, executionContext runner.ExecutionContext) error {
			conversation, cleanup, err := executor.BeginConversation(context.Background(), executionContext)
			if err != nil {
				return err
			}
			defer cleanup()
			if _, err := conversation.RunTurn(context.Background(), "go"); err != nil {
				return err
			}
			return conversation.Finalize(context.Background())
		},
	}
	tests := []struct {
		name          string
		missingBefore bool
		missingAfter  bool
		want          string
	}{
		{"never there", true, true, "pytest"},
		{"removed by the agent", false, true, ""},
		{"installed by the agent", true, false, ""},
	}
	for entryPoint, run := range entryPoints {
		for _, tt := range tests {
			t.Run(entryPoint+"/"+tt.name, func(t *testing.T) {
				agentRan := false
				session := sandbox.NewFakeSession("missing-command")
				session.SetExecFunc(func(request sandbox.ExecRequest, _ map[string][]byte) (sandbox.ExecResult, error) {
					if slices.Contains(request.Command, missingCommandProbeScript) {
						if agentRan && tt.missingAfter || !agentRan && tt.missingBefore {
							return sandbox.ExecResult{Stdout: "pytest\n"}, nil
						}
						return sandbox.ExecResult{}, nil
					}
					if slices.Contains(request.Command, "pytest -q") {
						return sandbox.ExecResult{ExitCode: 127}, nil
					}
					return sandbox.ExecResult{}, nil
				})
				client := &scriptedProviderClient{t: t, steps: []providerStep{{
					validate: func(*testing.T, provider.Request) { agentRan = true },
					response: provider.Response{
						ProviderKey:  "openai",
						FinishReason: "tool_calls",
						ToolCalls:    []provider.ToolCall{{ID: "call-submit", Name: submitToolName, Arguments: []byte(`{"answer":"done"}`)}},
					},
				}}}
				observer := &verificationObserver{}
				executor := NewNativeExecutor(client, &sandbox.FakeProvider{NextSession: session}, observer)
				if err := run(executor, codeExecutionContext(t, "pytest -q")); err != nil {
					t.Fatal(err)
				}
				if got := codeExecutionResult(t, observer.results).MissingCommand; got != tt.want {
					t.Fatalf("missing_command = %q, want %q", got, tt.want)
				}
			})
		}
	}
}

// If a required command is missing, the check must not be able to pass. The
// input selects from fixed harmless parts, because the command really runs.
func FuzzRequiredCommands(f *testing.F) {
	parts := []string{
		"true", "false", "no-such-a", "no-such-b", "X=1 no-such-a", "'no-such-b' x", "! no-such-a",
		"sh -c 'exit 127'", `echo "x; no-such-a && y"`, `echo a\;no-such-b`, "no-such-a 2>&1", "exit 0", `no-such-a "(x || y) # z"`,
		"{ no-such-a", "no-such-b; }", "if true; then exit 0; fi", ">/dev/null true",
	}
	separators := []string{" && ", "; ", " | ", " || ", "\n", " & ", " &&\n", " && \\\n"}
	f.Add([]byte{0, 0, 2})
	f.Add([]byte{2, 1, 0})
	f.Add([]byte{1, 3, 2})
	f.Add([]byte{0, 0, 11, 1, 3})
	f.Fuzz(func(t *testing.T, choices []byte) {
		if len(choices) > 9 {
			return
		}
		var command strings.Builder
		for i, choice := range choices {
			if i%2 == 0 {
				command.WriteString(parts[int(choice)%len(parts)])
			} else if i+1 < len(choices) {
				command.WriteString(separators[int(choice)%len(separators)])
			}
		}
		names := requiredCommands(command.String())
		if !slices.ContainsFunc(names, func(name string) bool { return strings.HasPrefix(name, "no-such-") }) {
			return
		}
		result, err := (&localShellSession{}).Exec(context.Background(), sandbox.ExecRequest{Command: []string{"sh", "-c", command.String()}})
		if err != nil {
			t.Fatal(err)
		}
		if result.ExitCode == 0 {
			t.Fatalf("%q needs %q but passed without it", command.String(), names)
		}
	})
}
