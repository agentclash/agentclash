package vibe

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// Freeze a funding account through a cost conflict, inspect it through
// ListFrozenAccounts, unfreeze it through UnfreezeAccount with reviewer and
// reason, verify the audit trail, and start a new attempt (#1399).
func TestAccountReviewListAndUnfreezeResumesAttempts(t *testing.T) {
	s := integrationStore(t)
	ctx := context.Background()
	cfg := testConfig()

	v := anonSession(t, s)
	o, _ := submitPlan(t, s, v, cfg, 100000000)
	if _, _, err := s.Start(ctx, o.ID); err != nil {
		t.Fatal(err)
	}
	a1 := Attempt{
		ID:          uuid.New(),
		OperationID: o.ID,
		Step:        "target:1",
		Role:        Target,
		Model:       o.Models.Target,
		Policy:      json.RawMessage(`{}`),
		RequestHash: "review-conflict-1",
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
	responseCost := int64(6000000)
	requireFault(t, s.EndAttempt(ctx, a1, "reply", json.RawMessage(`{"output_tokens":12}`), &responseCost, nil), "reconciliation_conflict")

	// While frozen, a new attempt on the operation is rejected.
	a2 := a1
	a2.ID, a2.Step, a2.RequestHash = uuid.New(), "target:2", "review-after-unfreeze"
	requireFault(t, s.BeginAttempt(ctx, a2), "accounting_unavailable")

	// Operators can list frozen accounts and see the conflict evidence.
	frozen, err := s.ListFrozenAccounts(ctx)
	if err != nil {
		t.Fatal(err)
	}
	var targetAccounts []FrozenAccount
	for _, acc := range frozen {
		for _, c := range acc.Conflicts {
			if c.AttemptID == a1.ID {
				targetAccounts = append(targetAccounts, acc)
				var ev costEvidence
				if err := json.Unmarshal(c.Evidence, &ev); err != nil || !ev.Conflict || ev.ResponseCost == nil || *ev.ResponseCost != responseCost {
					t.Fatalf("unexpected conflict evidence: %s err=%v", string(c.Evidence), err)
				}
			}
		}
	}
	if len(targetAccounts) == 0 {
		t.Fatalf("ListFrozenAccounts did not return the account frozen by attempt %s", a1.ID)
	}

	// Guarded validation checks.
	_, err = s.UnfreezeAccount(ctx, targetAccounts[0].AccountID, "", "missing reviewer")
	requireFault(t, err, "invalid_review")
	_, err = s.UnfreezeAccount(ctx, targetAccounts[0].AccountID, "ops@agentclash.dev", "   ")
	requireFault(t, err, "invalid_review")
	_, err = s.UnfreezeAccount(ctx, "missing:"+uuid.NewString(), "ops@agentclash.dev", "not found")
	requireFault(t, err, "account_not_found")

	// Unfreeze every frozen account belonging to this operation and verify the audit log.
	for _, acc := range targetAccounts {
		review, err := s.UnfreezeAccount(ctx, acc.AccountID, "ops@agentclash.dev", "Verified provider cost discrepancy with OpenRouter")
		if err != nil {
			t.Fatalf("UnfreezeAccount(%q) failed: %v", acc.AccountID, err)
		}
		if review.AccountID != acc.AccountID || review.Action != "unfreeze" || review.Reviewer != "ops@agentclash.dev" || review.CreatedAt.IsZero() {
			t.Fatalf("unexpected review record: %+v", review)
		}
		// Guarded transition: unfreezing an already-enabled account fails.
		_, err = s.UnfreezeAccount(ctx, acc.AccountID, "ops@agentclash.dev", "duplicate")
		requireFault(t, err, "account_not_frozen")

		reviews, err := s.ListAccountReviews(ctx, acc.AccountID)
		if err != nil || len(reviews) != 1 || reviews[0].ID != review.ID {
			t.Fatalf("audit trail missing review: reviews=%+v err=%v", reviews, err)
		}
	}

	// After unfreezing, starting a new attempt succeeds.
	if err := s.BeginAttempt(ctx, a2); err != nil {
		t.Fatalf("BeginAttempt failed after unfreezing account: %v", err)
	}
}

func TestAccountReviewUnfreezesOverCeilingSubsidyAccount(t *testing.T) {
	s := integrationStore(t)
	ctx := context.Background()
	cfg := testConfig()

	guest1 := anonSession(t, s)
	guest2 := anonSession(t, s)
	models := DefaultModels()
	models.Target = "test/overrun-unfreeze-" + uuid.NewString()
	sub := Submission{ClientID: uuid.New(), Revision: guest1.Revision, Kind: "check", Models: models}
	plan := Plan{Submission: sub, Anonymous: true, Cases: []string{"c1"}, ChecksPerCase: 1, Calls: 2, MaxCost: 100000000}
	o1, err := s.Submit(ctx, guest1.Actor, guest1.ID, sub, plan, cfg)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.Start(ctx, o1.ID); err != nil {
		t.Fatal(err)
	}
	a1 := Attempt{ID: uuid.New(), OperationID: o1.ID, Step: "target:c1", Role: Target, Model: models.Target, Policy: json.RawMessage(`{}`), RequestHash: "overrun", InputBound: 1000, MaxOutput: 100, MaxCost: 10000000}
	if err := s.BeginAttempt(ctx, a1); err != nil {
		t.Fatal(err)
	}
	// Over-ceiling cost freezes all backing accounts including shared subsidy.
	if err := s.ReconcileCost(ctx, a1.ID, 11000000, json.RawMessage(`{"cost":0.011}`)); err != nil {
		t.Fatal(err)
	}

	// Guest 2 is blocked while shared subsidy accounts are frozen.
	sub2 := Submission{ClientID: uuid.New(), Revision: guest2.Revision, Kind: "check", Models: DefaultModels()}
	plan2 := Plan{Submission: sub2, Anonymous: true, Cases: []string{"c1"}, ChecksPerCase: 1, Calls: 2, MaxCost: 100000000}
	_, err = s.Submit(ctx, guest2.Actor, guest2.ID, sub2, plan2, cfg)
	requireFault(t, err, "trial_capacity_reached")

	// Unfreeze the shared subsidy accounts for this campaign.
	frozen, err := s.ListFrozenAccounts(ctx)
	if err != nil {
		t.Fatal(err)
	}
	unfroze := 0
	prefix := "subsidy:" + cfg.Campaign
	for _, acc := range frozen {
		if strings.HasPrefix(acc.AccountID, prefix) {
			if _, err := s.UnfreezeAccount(ctx, acc.AccountID, "ops@agentclash.dev", "Disabled bad model profile; restoring shared subsidy"); err != nil {
				t.Fatal(err)
			}
			unfroze++
		}
	}
	if unfroze != 2 {
		t.Fatalf("expected to unfreeze 2 subsidy accounts for campaign %q, unfroze %d", cfg.Campaign, unfroze)
	}

	// Guest 2 can now submit a new free-trial operation.
	sub2.ClientID = uuid.New()
	plan2.Submission = sub2
	if _, err := s.Submit(ctx, guest2.Actor, guest2.ID, sub2, plan2, cfg); err != nil {
		t.Fatalf("guest 2 still blocked after unfreezing subsidy accounts: %v", err)
	}
}
