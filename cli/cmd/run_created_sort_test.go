package cmd

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"sort"
	"testing"
	"time"

	"github.com/agentclash/agentclash/cli/internal/config"
)

func TestRunCreatedNewerComparesTimesNotText(t *testing.T) {
	cases := []struct {
		name  string
		a, b  string
		newer bool
	}{
		{"fraction after whole second", "2026-12-08T10:00:00.5Z", "2026-12-08T10:00:00Z", true},
		{"whole second before fraction", "2026-12-08T10:00:00Z", "2026-12-08T10:00:00.5Z", false},
		{"shorter fraction is later", "2026-12-08T10:00:00.5Z", "2026-12-08T10:00:00.123456Z", true},
		{"offset that is later in UTC", "2026-12-08T10:00:00Z", "2026-12-08T15:00:00+05:30", true},
		{"offset that is earlier in UTC", "2026-12-08T15:00:00+05:30", "2026-12-08T10:00:00Z", false},
		{"same instant, different offsets", "2026-12-08T15:30:00+05:30", "2026-12-08T10:00:00Z", false},
		{"same instant, other order", "2026-12-08T10:00:00Z", "2026-12-08T15:30:00+05:30", false},
		{"parsed beats unparsed", "2026-01-01T00:00:00Z", "zzzz", true},
		{"unparsed loses to parsed", "zzzz", "2026-01-01T00:00:00Z", false},
		{"parsed beats empty", "2026-01-01T00:00:00Z", "", true},
		{"two unparsed keep text order", "b", "a", true},
		{"two unparsed keep text order, reversed", "a", "b", false},
		{"identical", "2026-12-08T10:00:00Z", "2026-12-08T10:00:00Z", false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := runCreatedNewer(runWorkflowSummary{CreatedAt: tc.a}, runWorkflowSummary{CreatedAt: tc.b})
			if got != tc.newer {
				t.Fatalf("runCreatedNewer(%q, %q) = %v, want %v", tc.a, tc.b, got, tc.newer)
			}
		})
	}
}

var sortTestZones = []*time.Location{
	time.UTC,
	time.FixedZone("IST", 5*3600+1800),
	time.FixedZone("PST", -8*3600),
	time.FixedZone("NPT", 5*3600+2700),
}

// FuzzRunCreatedNewer checks the comparison against time.Time for any two
// instants, written with any fraction length and offset the API could send.
func FuzzRunCreatedNewer(f *testing.F) {
	f.Add(int64(1765188000), uint32(500000000), uint8(0), int64(1765188000), uint32(0), uint8(0))
	f.Add(int64(1765188000), uint32(0), uint8(1), int64(1765168200), uint32(0), uint8(0))
	f.Add(int64(1765188000), uint32(123456000), uint8(2), int64(1765188000), uint32(5), uint8(3))
	f.Fuzz(func(t *testing.T, aSec int64, aNano uint32, aZone uint8, bSec int64, bNano uint32, bZone uint8) {
		// Keep years in 1970..9999 in every test zone so RFC 3339 can
		// represent them: stop a day before 9999-12-31T23:59:59Z.
		const maxSec = 253402300799 - 86400
		aSec, bSec = abs64(aSec)%maxSec, abs64(bSec)%maxSec
		aTime := time.Unix(aSec, int64(aNano%1e9)).In(sortTestZones[int(aZone)%len(sortTestZones)])
		bTime := time.Unix(bSec, int64(bNano%1e9)).In(sortTestZones[int(bZone)%len(sortTestZones)])
		a := runWorkflowSummary{CreatedAt: aTime.Format(time.RFC3339Nano)}
		b := runWorkflowSummary{CreatedAt: bTime.Format(time.RFC3339Nano)}
		if got, want := runCreatedNewer(a, b), aTime.After(bTime); got != want {
			t.Fatalf("runCreatedNewer(%q, %q) = %v, want %v", a.CreatedAt, b.CreatedAt, got, want)
		}
		if runCreatedNewer(a, b) && runCreatedNewer(b, a) {
			t.Fatalf("both %q and %q are newer than each other", a.CreatedAt, b.CreatedAt)
		}
	})
}

func abs64(v int64) int64 {
	if v < 0 {
		if v == -v { // math.MinInt64
			return 0
		}
		return -v
	}
	return v
}

// Sorting a shuffled list must give newest first, with every unparsable
// created_at after every parsable one.
func TestRunCreatedNewerSortsShuffledRunsNewestFirst(t *testing.T) {
	rng := rand.New(rand.NewSource(1))
	for trial := 0; trial < 500; trial++ {
		runs := make([]runWorkflowSummary, 2+rng.Intn(12))
		for i := range runs {
			if rng.Intn(6) == 0 {
				runs[i] = runWorkflowSummary{ID: "bad", CreatedAt: []string{"", "not-a-time", "2026-13-01"}[rng.Intn(3)]}
				continue
			}
			when := time.Unix(1765188000+int64(rng.Intn(5)), int64(rng.Intn(4))*250_000_000)
			runs[i] = runWorkflowSummary{CreatedAt: when.In(sortTestZones[rng.Intn(len(sortTestZones))]).Format(time.RFC3339Nano)}
		}
		sort.SliceStable(runs, func(i, j int) bool { return runCreatedNewer(runs[i], runs[j]) })
		seenUnparsed := false
		var prev time.Time
		for i, run := range runs {
			parsed, err := time.Parse(time.RFC3339Nano, run.CreatedAt)
			if err != nil {
				seenUnparsed = true
				continue
			}
			if seenUnparsed {
				t.Fatalf("trial %d: parsable %q sorted after an unparsable value: %#v", trial, run.CreatedAt, runs)
			}
			if i > 0 && parsed.After(prev) {
				t.Fatalf("trial %d: %q sorted after an older run: %#v", trial, run.CreatedAt, runs)
			}
			prev = parsed
		}
	}
}

// The API trims trailing zeros from fractional seconds, so the newest run
// sorts first as text. The fixture lists the older run first, so a command
// that skips the sort or sorts by text picks the wrong run.
func latestRunsFixture() map[string]any {
	return map[string]any{
		"items": []map[string]any{
			{"id": "run-old", "workspace_id": "ws-1", "name": "Old", "status": "completed", "created_at": "2026-12-08T10:00:00Z"},
			{"id": "run-new", "workspace_id": "ws-1", "name": "New", "status": "completed", "created_at": "2026-12-08T10:00:00.5Z"},
		},
	}
}

func TestEvalScorecardPicksNewestRunWhenFractionsDiffer(t *testing.T) {
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	t.Setenv("AGENTCLASH_TOKEN", "test-tok")
	srv := fakeAPI(t, map[string]http.HandlerFunc{
		"GET /v1/workspaces/ws-1/runs": jsonHandler(200, latestRunsFixture()),
		"GET /v1/runs/run-new/agents": jsonHandler(200, map[string]any{
			"items": []map[string]any{{"id": "agent-new", "run_id": "run-new", "label": "candidate", "status": "completed"}},
		}),
		"GET /v1/runs/run-old/agents": jsonHandler(200, map[string]any{
			"items": []map[string]any{{"id": "agent-old", "run_id": "run-old", "label": "candidate", "status": "completed"}},
		}),
		"GET /v1/scorecards/agent-new": jsonHandler(200, map[string]any{"state": "ready", "run_agent_id": "agent-new", "run_agent_status": "completed", "overall_score": 0.9}),
		"GET /v1/scorecards/agent-old": jsonHandler(200, map[string]any{"state": "ready", "run_agent_id": "agent-old", "run_agent_status": "completed", "overall_score": 0.1}),
	})
	defer srv.Close()

	stdout := captureStdout(t)
	if err := executeCommand(t, []string{"eval", "scorecard", "-w", "ws-1", "--json"}, srv.URL); err != nil {
		t.Fatalf("eval scorecard error: %v", err)
	}
	var payload map[string]any
	if err := json.Unmarshal([]byte(stdout.finish()), &payload); err != nil {
		t.Fatalf("Unmarshal() error: %v", err)
	}
	if got := mapString(mapObject(payload, "candidate"), "run_id"); got != "run-new" {
		t.Fatalf("candidate.run_id = %q, want run-new (10:00:00.5 is after 10:00:00)", got)
	}
}

func TestCompareLatestPicksNewestCandidateWhenFractionsDiffer(t *testing.T) {
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	t.Setenv("AGENTCLASH_TOKEN", "test-tok")
	if err := config.Save(config.UserConfig{
		BaselineBookmarks: map[string]config.BaselineBookmark{
			"ws-1": {RunID: "run-base", RunAgentID: "agent-base", RunName: "Baseline", RunAgentLabel: "baseline-agent"},
		},
	}); err != nil {
		t.Fatalf("Save() error: %v", err)
	}
	srv := fakeAPI(t, map[string]http.HandlerFunc{
		"GET /v1/workspaces/ws-1/runs": jsonHandler(200, latestRunsFixture()),
		"GET /v1/runs/run-new/agents": jsonHandler(200, map[string]any{
			"items": []map[string]any{{"id": "agent-new", "run_id": "run-new", "label": "candidate-agent", "status": "completed"}},
		}),
		"GET /v1/runs/run-old/agents": jsonHandler(200, map[string]any{
			"items": []map[string]any{{"id": "agent-old", "run_id": "run-old", "label": "candidate-agent", "status": "completed"}},
		}),
		"GET /v1/compare": jsonHandler(200, map[string]any{"state": "ready", "status": "no_change"}),
	})
	defer srv.Close()

	stdout := captureStdout(t)
	if err := executeCommand(t, []string{"compare", "latest", "-w", "ws-1", "--json"}, srv.URL); err != nil {
		t.Fatalf("compare latest: %v", err)
	}
	var payload map[string]any
	if err := json.Unmarshal([]byte(stdout.finish()), &payload); err != nil {
		t.Fatalf("compare latest JSON: %v", err)
	}
	if got := mapString(mapObject(payload, "candidate"), "run_id"); got != "run-new" {
		t.Fatalf("candidate.run_id = %q, want run-new (10:00:00.5 is after 10:00:00)", got)
	}
}

func TestSortTranscriptEventsBreaksSequenceTiesByTime(t *testing.T) {
	events := []transcriptEvent{
		{EventID: "e-later", RunAgentID: "agent-a", SequenceNumber: 1, OccurredAt: "2026-12-08T10:00:00.5Z"},
		{EventID: "e-earlier", RunAgentID: "agent-b", SequenceNumber: 1, OccurredAt: "2026-12-08T10:00:00Z"},
		{EventID: "e-offset", RunAgentID: "agent-c", SequenceNumber: 1, OccurredAt: "2026-12-08T15:30:00.25+05:30"},
	}
	sortTranscriptEvents(events)
	got := []string{events[0].EventID, events[1].EventID, events[2].EventID}
	want := []string{"e-earlier", "e-offset", "e-later"}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("order = %v, want %v", got, want)
		}
	}
}

func TestCIBaselineRunNewerBreaksFinishTiesByCreatedTime(t *testing.T) {
	older := runWorkflowSummary{ID: "run-b", FinishedAt: "2026-12-08T11:00:00Z", CreatedAt: "2026-12-08T10:00:00Z"}
	newer := runWorkflowSummary{ID: "run-a", FinishedAt: "2026-12-08T11:00:00Z", CreatedAt: "2026-12-08T10:00:00.5Z"}
	if !ciBaselineRunNewer(newer, older) || ciBaselineRunNewer(older, newer) {
		t.Fatalf("ciBaselineRunNewer should prefer the run created at 10:00:00.5 over 10:00:00")
	}
	sameInstant := runWorkflowSummary{ID: "run-c", FinishedAt: "2026-12-08T11:00:00Z", CreatedAt: "2026-12-08T15:30:00.5+05:30"}
	if !ciBaselineRunNewer(sameInstant, newer) {
		t.Fatalf("runs created at the same instant should fall back to the higher ID")
	}
}
