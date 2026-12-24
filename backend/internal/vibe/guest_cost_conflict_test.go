package vibe

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// A cost conflict for one guest must freeze only that guest's trial account(s)
// and leave the shared campaign/daily subsidy accounts enabled so other guests
// can still run free trials (#1400).
func TestGuestCostConflictDoesNotBlockOtherGuests(t *testing.T) {
	s := integrationStore(t)
	ctx := context.Background()
	cfg := testConfig()

	guest1 := anonSession(t, s)
	guest2 := anonSession(t, s)

	o1, _ := submitPlan(t, s, guest1, cfg, 100000000)
	if _, _, err := s.Start(ctx, o1.ID); err != nil {
		t.Fatal(err)
	}
	a1 := Attempt{
		ID:          uuid.New(),
		OperationID: o1.ID,
		Step:        "target:1",
		Role:        Target,
		Model:       o1.Models.Target,
		Policy:      json.RawMessage(`{}`),
		RequestHash: "guest1-conflict",
		InputBound:  1000,
		MaxOutput:   100,
		MaxCost:     10000000,
	}
	if err := s.BeginAttempt(ctx, a1); err != nil {
		t.Fatal(err)
	}
	if err := s.ReconcileCost(ctx, a1.ID, 5000000, json.RawMessage(`{"cost":0.005}`)); err != nil {
		t.Fatal(err)
	}
	conflictCost := int64(6000000)
	requireFault(t, s.EndAttempt(ctx, a1, "reply", json.RawMessage(`{"output_tokens":10}`), &conflictCost, nil), "reconciliation_conflict")

	// Verify guest 1's own accounts are frozen while shared subsidy accounts stay enabled.
	rows, err := s.DB.Query(ctx, `SELECT r.account_id, a.disabled FROM vibe_reservations r JOIN vibe_accounts a ON a.id=r.account_id WHERE r.operation_id=$1 ORDER BY r.account_id`, o1.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	subsidyCount, guestFrozenCount := 0, 0
	for rows.Next() {
		var id string
		var disabled bool
		if err = rows.Scan(&id, &disabled); err != nil {
			t.Fatal(err)
		}
		if strings.HasPrefix(id, "subsidy:") {
			subsidyCount++
			if disabled {
				t.Fatalf("shared subsidy account %q was frozen by a guest cost conflict", id)
			}
		} else {
			if !disabled {
				t.Fatalf("guest funding account %q was not frozen by its cost conflict", id)
			}
			guestFrozenCount++
		}
	}
	if err = rows.Err(); err != nil {
		t.Fatal(err)
	}
	if subsidyCount != 2 || guestFrozenCount == 0 {
		t.Fatalf("unexpected account partition: subsidyCount=%d guestFrozenCount=%d", subsidyCount, guestFrozenCount)
	}

	// Guest 1 is blocked from starting another attempt on the running operation.
	a1Next := a1
	a1Next.ID, a1Next.Step = uuid.New(), "target:2"
	requireFault(t, s.BeginAttempt(ctx, a1Next), "accounting_unavailable")

	// Guest 2 on the same campaign is completely unaffected and can reserve, execute, and settle.
	o2, _ := submitPlan(t, s, guest2, cfg, 100000000)
	if _, _, err := s.Start(ctx, o2.ID); err != nil {
		t.Fatal(err)
	}
	a2 := Attempt{
		ID:          uuid.New(),
		OperationID: o2.ID,
		Step:        "target:1",
		Role:        Target,
		Model:       o2.Models.Target,
		Policy:      json.RawMessage(`{}`),
		RequestHash: "guest2-ok",
		InputBound:  1000,
		MaxOutput:   100,
		MaxCost:     10000000,
	}
	if err := s.BeginAttempt(ctx, a2); err != nil {
		t.Fatalf("guest 2 blocked after guest 1 conflict: %v", err)
	}
	okCost := int64(4000000)
	if err := s.EndAttempt(ctx, a2, "ok", json.RawMessage(`{"output_tokens":8}`), &okCost, nil); err != nil {
		t.Fatal(err)
	}
	if err := s.Finish(ctx, o2.ID, nil); err != nil {
		t.Fatal(err)
	}
	settled2, err := s.Operation(ctx, o2.ID)
	if err != nil || settled2.Billing != Settled || settled2.ActualCost == nil || *settled2.ActualCost != okCost {
		t.Fatalf("guest 2 operation did not settle cleanly: op=%+v err=%v", settled2, err)
	}
}
