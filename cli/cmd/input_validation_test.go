package cmd

import (
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/google/uuid"
)

const canonicalTestID = "abcdefab-2222-4222-8222-abcdefabcdef"

func TestCanonicalUUIDReturnsLowercaseHyphenatedForm(t *testing.T) {
	for _, value := range []string{
		canonicalTestID,
		strings.ToUpper(canonicalTestID),
		"urn:uuid:" + canonicalTestID,
		"{" + canonicalTestID + "}",
		strings.ReplaceAll(canonicalTestID, "-", ""),
	} {
		id, err := canonicalUUID("--run", value)
		if err != nil || id != canonicalTestID {
			t.Errorf("canonicalUUID(%q) = %q, %v, want %s", value, id, err, canonicalTestID)
		}
	}
}

func TestCanonicalUUIDRejectsOtherValues(t *testing.T) {
	for _, bad := range []string{
		"", "run-1", "22222222-2222-4222-8222", " " + canonicalTestID,
		"[" + canonicalTestID + "]", "x" + canonicalTestID + "y",
	} {
		id, err := canonicalUUID("--run", bad)
		local := assertCLIErrorCode(t, err, "invalid_argument")
		assertExitCode(t, err, exitValidationError)
		if id != "" || local.Details["argument"] != "--run" || local.Details["value"] != bad {
			t.Fatalf("id = %q details = %v, want no ID, and the argument and value", id, local.Details)
		}
	}
}

// Each command must send the canonical form in the path and in the body.
func TestCommandsSendCanonicalUUIDs(t *testing.T) {
	urn := "urn:uuid:" + strings.ToUpper(canonicalTestID)
	const otherID = "12345678-2222-4222-8222-abcdefabcdef"
	otherURN := "urn:uuid:" + strings.ToUpper(otherID)
	for name, tc := range map[string]struct {
		args []string
		want []string // substrings of "METHOD path?query body" of the last request
	}{
		"deployment delete":       {[]string{"deployment", "delete", urn, "--yes"}, []string{"/agent-deployments/" + canonicalTestID}},
		"dataset baseline create": {[]string{"dataset", "baseline", "create", urn, "--run", otherURN, "--deployment", urn}, []string{"/datasets/" + canonicalTestID + "/", `"run_id":"` + otherID, `"agent_deployment_id":"` + canonicalTestID}},
		"dataset baseline list":   {[]string{"dataset", "baseline", "list", urn}, []string{"/datasets/" + canonicalTestID + "/baselines"}},
		"tryout get":              {[]string{"tryout", "get", urn}, []string{"/" + canonicalTestID}},
		"tryout events":           {[]string{"tryout", "events", urn}, []string{"/" + canonicalTestID + "/events"}},
		"tryout artifacts":        {[]string{"tryout", "artifacts", urn}, []string{"/" + canonicalTestID + "/artifacts"}},
		"tryout rerun":            {[]string{"tryout", "rerun", urn, "--model", "openai/m"}, []string{"/" + canonicalTestID + "/"}},
		"tryout compare":          {[]string{"tryout", "compare", urn, otherURN}, []string{`["` + canonicalTestID + `","` + otherID + `"]`}},
		"tryout promote":          {[]string{"tryout", "promote", urn}, []string{"/" + canonicalTestID + "/promote-to-eval"}},
		"evalset scan":            {[]string{"evalset", "scan", urn}, []string{"/eval-sets/" + canonicalTestID + "/"}},
		"evalset finding list":    {[]string{"evalset", "finding", "list", urn}, []string{"/eval-sets/" + canonicalTestID + "/"}},
		"evalset finding update":  {[]string{"evalset", "finding", "update", urn, "--status", "triaged"}, []string{"/scan-findings/" + canonicalTestID}},
		"connector revoke":        {[]string{"connector", "revoke", urn, "--yes"}, []string{"/" + canonicalTestID + "/revoke"}},
		"share create":            {[]string{"share", "create", "--resource-type", "run_scorecard", "--resource-id", urn}, []string{`"resource_id":"` + canonicalTestID}},
		"share update":            {[]string{"share", "update", urn, "--search-indexing"}, []string{"/share-links/" + canonicalTestID}},
		"share revoke":            {[]string{"share", "revoke", urn, "--yes"}, []string{"/share-links/" + canonicalTestID}},
		"calibration create":      {[]string{"calibration", "create", "--run-agent", urn, "--turn", "1", "--score", "3"}, []string{canonicalTestID}},
		"arena vote":              {[]string{"arena", "vote", urn, "--winner-run-agent", otherURN}, []string{`"task_id":"` + canonicalTestID, `"winner_run_agent_id":"` + otherID}},
		"run insights":            {[]string{"run", "insights", urn, "--provider-account", otherURN, "--model", "m"}, []string{"/runs/" + canonicalTestID + "/", otherID}},
		"emergency stop":          {[]string{"workspace", "emergency-stop", "--yes", "-w", urn}, []string{"/workspaces/" + canonicalTestID + "/"}},
	} {
		t.Run(name, func(t *testing.T) {
			isolateCLIEnv(t)
			var last string
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				body, _ := io.ReadAll(r.Body)
				last = r.Method + " " + r.URL.RequestURI() + " " + string(body)
				w.WriteHeader(http.StatusNotFound)
			}))
			defer srv.Close()
			args := tc.args
			if name != "emergency stop" {
				args = append(args, "-w", "ws-1")
			}
			err := executeCommand(t, args, srv.URL)
			assertExitCode(t, err, exitNotFound)
			for _, want := range tc.want {
				if !strings.Contains(last, want) {
					t.Errorf("request = %q, want %q", last, want)
				}
			}
			if strings.Contains(last, "urn:") {
				t.Errorf("request = %q contains the raw input", last)
			}
		})
	}
}

func TestEvalsetRefsResolveToCanonicalUUIDs(t *testing.T) {
	urn := "urn:uuid:" + strings.ToUpper(canonicalTestID)
	if id, err := resolveEvalsetPackRef(nil, nil, "ws-1", urn); err != nil || id != canonicalTestID {
		t.Errorf("pack ref = %q, %v", id, err)
	}
	if id, err := resolveEvalsetAgentRef(nil, nil, "ws-1", urn); err != nil || id != canonicalTestID {
		t.Errorf("agent ref = %q, %v", id, err)
	}
}

func FuzzCanonicalUUID(f *testing.F) {
	for _, seed := range []string{"", canonicalTestID, "[" + canonicalTestID + "]", "{" + canonicalTestID + "}", "urn:uuid:" + canonicalTestID} {
		f.Add(seed)
	}
	accepted := regexp.MustCompile(`^(?i:urn:uuid:)?[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$|^\{[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\}$|^[0-9a-fA-F]{32}$`)
	f.Fuzz(func(t *testing.T, value string) {
		id, err := canonicalUUID("id", value)
		if (err == nil) != accepted.MatchString(value) {
			t.Fatalf("canonicalUUID(%q) = %q, %v", value, id, err)
		}
		if err == nil && (id != strings.ToLower(id) || len(id) != 36 || uuid.MustParse(id) != uuid.MustParse(value)) {
			t.Fatalf("canonicalUUID(%q) = %q, not the same UUID in canonical form", value, id)
		}
	})
}

func TestRequireOneOf(t *testing.T) {
	allowed := []string{"left", "right"}
	if err := requireOneOf("winner", "left", allowed); err != nil {
		t.Fatalf("allowed value rejected: %v", err)
	}
	err := requireOneOf("winner", "middle", allowed)
	local := assertCLIErrorCode(t, err, "invalid_argument")
	assertExitCode(t, err, exitValidationError)
	if !strings.Contains(local.Message, "left, right") || local.Details["flag"] != "--winner" {
		t.Fatalf("error = %q details = %v, want the allowed values and the flag", local.Message, local.Details)
	}
}
