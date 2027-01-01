package engine

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"path"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode"

	"github.com/agentclash/agentclash/runtime/runner"
	"github.com/agentclash/agentclash/runtime/sandbox"
	"github.com/agentclash/agentclash/runtime/scoring"
)

// extractPostExecutionChecks loads post-execution check declarations from the
// challenge pack manifest's evaluation spec. Returns nil when the manifest
// cannot be parsed or contains no checks.
func extractPostExecutionChecks(executionContext runner.ExecutionContext) []scoring.PostExecutionCheck {
	if len(executionContext.ChallengePackVersion.Manifest) == 0 {
		return nil
	}
	spec, err := scoring.LoadEvaluationSpec(executionContext.ChallengePackVersion.Manifest)
	if err != nil {
		return nil
	}
	return spec.PostExecutionChecks
}

type codeExecutionCheck struct {
	ValidatorKey string
	Target       string
	TargetPath   string
	Config       scoring.CodeExecutionConfig
}

func collectPostExecutionVerification(
	ctx context.Context,
	session sandbox.Session,
	executionContext runner.ExecutionContext,
	missingBeforeAgent []string,
) []PostExecutionVerificationResult {
	results := []PostExecutionVerificationResult{}
	if checks := extractCodeExecutionChecks(executionContext); len(checks) > 0 {
		results = append(results, executeCodeExecutionChecks(ctx, session, executionContext, checks, missingBeforeAgent)...)
	}
	if checks := extractPostExecutionChecks(executionContext); len(checks) > 0 {
		results = append(results, executePostExecutionChecks(ctx, session, checks)...)
	}
	return results
}

func extractCodeExecutionChecks(executionContext runner.ExecutionContext) []codeExecutionCheck {
	if len(executionContext.ChallengePackVersion.Manifest) == 0 {
		return nil
	}
	spec, err := scoring.LoadEvaluationSpec(executionContext.ChallengePackVersion.Manifest)
	if err != nil {
		return nil
	}

	postChecks := make(map[string]scoring.PostExecutionCheck, len(spec.PostExecutionChecks))
	for _, check := range spec.PostExecutionChecks {
		postChecks[check.Key] = check
	}

	results := make([]codeExecutionCheck, 0)
	for _, validator := range spec.Validators {
		if validator.Type != scoring.ValidatorTypeCodeExecution {
			continue
		}
		cfg, err := scoring.ParseCodeExecutionConfig(validator.Config)
		if err != nil {
			continue
		}
		targetKey := strings.TrimSpace(strings.TrimPrefix(validator.Target, "file:"))
		check, ok := postChecks[targetKey]
		if !ok || check.Type != scoring.PostExecutionCheckTypeFileCapture {
			continue
		}
		results = append(results, codeExecutionCheck{
			ValidatorKey: validator.Key,
			Target:       validator.Target,
			TargetPath:   check.Path,
			Config:       cfg,
		})
	}

	return results
}

// executePostExecutionChecks reads the specified files and directories from the
// sandbox session and returns results suitable for observer emission. Each check
// produces one PostExecutionVerificationResult with a JSON payload.
func executePostExecutionChecks(
	ctx context.Context,
	session sandbox.Session,
	checks []scoring.PostExecutionCheck,
) []PostExecutionVerificationResult {
	results := make([]PostExecutionVerificationResult, 0, len(checks))
	var totalCaptured int64

	for _, check := range checks {
		switch check.Type {
		case scoring.PostExecutionCheckTypeFileCapture:
			capture := executeFileCaptureCheck(ctx, session, check, totalCaptured)
			totalCaptured += capture.Size
			payload, err := json.Marshal(capture)
			if err != nil {
				slog.Default().Warn("marshal file capture result", "key", check.Key, "error", err)
				continue
			}
			results = append(results, PostExecutionVerificationResult{
				Key:     check.Key,
				Type:    scoring.PostExecutionCheckTypeFileCapture,
				Payload: payload,
			})

		case scoring.PostExecutionCheckTypeDirectoryListing:
			listing := executeDirectoryListingCheck(ctx, session, check)
			payload, err := json.Marshal(listing)
			if err != nil {
				slog.Default().Warn("marshal directory listing result", "key", check.Key, "error", err)
				continue
			}
			results = append(results, PostExecutionVerificationResult{
				Key:     check.Key,
				Type:    scoring.PostExecutionCheckTypeDirectoryListing,
				Payload: payload,
			})
		}
	}
	return results
}

func executeCodeExecutionChecks(
	ctx context.Context,
	session sandbox.Session,
	executionContext runner.ExecutionContext,
	checks []codeExecutionCheck,
	missingBeforeAgent []string,
) []PostExecutionVerificationResult {
	results := make([]PostExecutionVerificationResult, 0, len(checks))
	for _, check := range checks {
		payload, err := json.Marshal(executeCodeExecutionCheck(ctx, session, executionContext, check, missingBeforeAgent))
		if err != nil {
			slog.Default().Warn("marshal code execution result", "validator_key", check.ValidatorKey, "error", err)
			continue
		}
		results = append(results, PostExecutionVerificationResult{
			Key:     check.ValidatorKey,
			Type:    string(scoring.ValidatorTypeCodeExecution),
			Payload: payload,
		})
	}
	return results
}

// executeFileCaptureCheck reads a single file from the sandbox, enforcing per-file
// and total capture size limits. Files that exceed the limit are truncated.
func executeFileCaptureCheck(
	ctx context.Context,
	session sandbox.Session,
	check scoring.PostExecutionCheck,
	totalCapturedSoFar int64,
) scoring.FileCaptureResult {
	result := scoring.FileCaptureResult{
		Key:  check.Key,
		Path: check.Path,
	}

	content, err := session.ReadFile(ctx, check.Path)
	if err != nil {
		// File does not exist or is unreadable.
		result.Exists = false
		return result
	}
	result.Exists = true
	result.Size = int64(len(content))

	maxSize := check.EffectiveMaxSizeBytes()

	// Enforce total capture budget.
	remaining := scoring.DefaultMaxTotalCaptureBytes - totalCapturedSoFar
	if remaining <= 0 {
		result.Content = ""
		result.Truncated = true
		return result
	}
	if maxSize > remaining {
		maxSize = remaining
	}

	if int64(len(content)) > maxSize {
		result.Content = string(content[:maxSize])
		result.Truncated = true
	} else {
		result.Content = string(content)
	}
	return result
}

// executeDirectoryListingCheck lists files in a sandbox directory. When
// check.Recursive is false the prefix is used as-is; the sandbox ListFiles
// implementation controls depth behavior.
func executeDirectoryListingCheck(
	ctx context.Context,
	session sandbox.Session,
	check scoring.PostExecutionCheck,
) scoring.DirectoryListingResult {
	result := scoring.DirectoryListingResult{
		Key:  check.Key,
		Path: check.Path,
	}

	files, err := session.ListFiles(ctx, check.Path)
	if err != nil {
		result.Entries = []scoring.DirectoryEntry{}
		return result
	}

	entries := make([]scoring.DirectoryEntry, 0, len(files))
	for _, f := range files {
		entries = append(entries, scoring.DirectoryEntry{
			Path: f.Path,
			Size: f.Size,
		})
	}
	result.Entries = entries
	return result
}

func executeCodeExecutionCheck(
	ctx context.Context,
	session sandbox.Session,
	executionContext runner.ExecutionContext,
	check codeExecutionCheck,
	missingBeforeAgent []string,
) scoring.CodeExecutionResult {
	testCommand := renderCaseTemplateCommand(check.Config.TestCommand, executionContext)
	result := scoring.CodeExecutionResult{
		ValidatorKey:  check.ValidatorKey,
		Target:        check.Target,
		TargetPath:    check.TargetPath,
		TestCommand:   testCommand,
		TimeoutMS:     check.Config.EffectiveTimeoutMS(),
		Scoring:       string(check.Config.Scoring),
		PassThreshold: check.Config.PassThreshold,
	}

	execResult, err := session.Exec(ctx, sandbox.ExecRequest{
		// Intentionally run through the sandbox shell so challenge-pack authors
		// can supply normal test commands (pipelines, env var expansion, `cd`,
		// etc.). This is safe here because the command executes inside the same
		// isolated ephemeral sandbox as the generated code under evaluation.
		Command:          []string{"sh", "-lc", testCommand},
		WorkingDirectory: defaultCodeExecutionWorkingDirectory(check.TargetPath),
		Timeout:          check.Config.EffectiveTimeout(),
	})
	if err != nil {
		if errors.Is(err, context.DeadlineExceeded) {
			result.TimedOut = true
			return result
		}
		result.ExecutionError = err.Error()
		return result
	}

	result.ExitCode = intPtr(execResult.ExitCode)
	result.Stdout = execResult.Stdout
	result.Stderr = execResult.Stderr

	passed, failed, errored, total, ok := scoring.ParseCodeExecutionCounts(execResult.Stdout, execResult.Stderr)
	if ok {
		result.PassedTests = intPtr(passed)
		result.FailedTests = intPtr(failed)
		result.ErrorTests = intPtr(errored)
		result.TotalTests = intPtr(total)
	}

	if execResult.ExitCode == shellCommandNotFoundExitCode {
		candidates := slices.DeleteFunc(requiredCommands(testCommand), func(name string) bool {
			return !slices.Contains(missingBeforeAgent, name)
		})
		// The test command can install a command itself, so look again.
		if missing := probeMissingCommands(ctx, session, candidates); len(missing) > 0 {
			result.MissingCommand = missing[0]
		}
	}
	return result
}

const (
	shellCommandNotFoundExitCode = 127
	missingCommandProbeTimeout   = 10 * time.Second

	missingCommandProbeScript = `for c do command -v "$c" >/dev/null 2>&1 || printf '%s\n' "$c"; done`
)

var (
	plainCommandNamePattern = regexp.MustCompile(`^[A-Za-z0-9_][A-Za-z0-9_.+-]*$`)
	assignmentPattern       = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*=`)
	// A substitution can nest quotes, and a changed PATH changes the lookup.
	unsupportedShellPattern = regexp.MustCompile("`|\\$\\(|(?:^|[^A-Za-z0-9_])PATH=")
)

// findMissingCommandsBeforeAgent returns the commands that the pack's
// code_execution checks need and the sandbox does not have. It must run before
// the agent, because the agent can remove a command or change the PATH.
func findMissingCommandsBeforeAgent(ctx context.Context, session sandbox.Session, executionContext runner.ExecutionContext) []string {
	var names []string
	for _, check := range extractCodeExecutionChecks(executionContext) {
		names = append(names, requiredCommands(renderCaseTemplateCommand(check.Config.TestCommand, executionContext))...)
	}
	return probeMissingCommands(ctx, session, names)
}

// probeMissingCommands returns the names that the sandbox shell cannot find. A
// failed lookup proves nothing, so it returns none.
func probeMissingCommands(ctx context.Context, session sandbox.Session, names []string) []string {
	if len(names) == 0 {
		return nil
	}
	probe, err := session.Exec(ctx, sandbox.ExecRequest{
		Command: append([]string{"sh", "-lc", missingCommandProbeScript, "sh"}, names...),
		Timeout: missingCommandProbeTimeout,
	})
	if err != nil || probe.ExitCode != 0 {
		return nil
	}
	reported := strings.Fields(probe.Stdout)
	return slices.DeleteFunc(slices.Clone(names), func(name string) bool {
		return !slices.Contains(reported, name)
	})
}

// requiredCommands returns the commands that testCommand cannot succeed
// without: the last command and the ones joined to it with &&. It returns none
// for shell syntax it does not follow, so those checks keep their normal score.
func requiredCommands(testCommand string) []string {
	if unsupportedShellPattern.MatchString(testCommand) {
		return nil
	}
	var names []string
	joined := true
	for _, segment := range splitShellSegments(testCommand) {
		if !joined {
			names = nil
		}
		joined = segment.joinedToNext
		for _, word := range segment.words {
			if assignmentPattern.MatchString(word) {
				continue
			}
			switch word {
			case "!", ".", "source", "eval", "alias", "exec", "exit", "if", "while", "until", "for", "case":
				return nil
			}
			if plainCommandNamePattern.MatchString(word) {
				names = append(names, word)
			}
			break
		}
	}
	return names
}

type shellSegment struct {
	words        []string
	joinedToNext bool // followed by &&
}

// splitShellSegments splits a command at ;, |, & and newlines outside quotes.
// It returns none if there is a subshell, comment, heredoc or || outside quotes.
func splitShellSegments(command string) []shellSegment {
	var segments []shellSegment
	var words []string
	var word strings.Builder
	inWord := false
	var quote rune

	endWord := func() {
		if inWord {
			words = append(words, word.String())
			word.Reset()
			inWord = false
		}
	}
	endSegment := func(joined bool) {
		endWord()
		if len(words) > 0 {
			segments = append(segments, shellSegment{words: words, joinedToNext: joined})
			words = nil
		}
	}

	runes := []rune(command)
	for i := 0; i < len(runes); i++ {
		r := runes[i]
		next := rune(0)
		if i+1 < len(runes) {
			next = runes[i+1]
		}
		switch {
		case r == '\\' && quote != '\'':
			i++
			if next != '\n' && next != 0 {
				word.WriteRune(next)
				inWord = true
			}
		case quote != 0:
			if r == quote {
				quote = 0
			} else {
				word.WriteRune(r)
			}
		case r == '\'' || r == '"':
			quote = r
			inWord = true
		case strings.ContainsRune("(#", r), r == '<' && next == '<', r == '|' && next == '|':
			return nil
		case r == '&' && next == '&':
			i++
			endSegment(true)
		case r == '&' && (next == '>' || i > 0 && strings.ContainsRune("<>", runes[i-1])):
			// Part of a redirection such as 2>&1.
			word.WriteRune(r)
			inWord = true
		case strings.ContainsRune(";|&\n", r):
			endSegment(false)
		case unicode.IsSpace(r):
			endWord()
		default:
			word.WriteRune(r)
			inWord = true
		}
	}
	endSegment(false)
	return segments
}

func defaultCodeExecutionWorkingDirectory(targetPath string) string {
	dir := path.Dir(strings.TrimSpace(targetPath))
	if dir == "." || dir == "/" || dir == "" {
		return "/workspace"
	}
	if strings.HasPrefix(dir, "/workspace") {
		return "/workspace"
	}
	return dir
}

func intPtr(value int) *int {
	return &value
}
