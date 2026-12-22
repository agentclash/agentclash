package vibe

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type FrozenAccount struct {
	AccountID string            `json:"account_id"`
	Balance   int64             `json:"balance_nano_usd"`
	Held      int64             `json:"held_nano_usd"`
	Conflicts []ConflictAttempt `json:"conflicts"`
}

type ConflictAttempt struct {
	AttemptID   uuid.UUID       `json:"attempt_id"`
	OperationID uuid.UUID       `json:"operation_id"`
	SessionID   uuid.UUID       `json:"session_id"`
	Model       string          `json:"model"`
	State       AttemptState    `json:"state"`
	MaxCost     int64           `json:"max_cost_nano_usd"`
	ActualCost  *int64          `json:"actual_cost_nano_usd,omitempty"`
	Evidence    json.RawMessage `json:"reconciliation_evidence"`
	CreatedAt   time.Time       `json:"created_at"`
	CompletedAt *time.Time      `json:"completed_at,omitempty"`
}

type AccountReview struct {
	ID        uuid.UUID `json:"id"`
	AccountID string    `json:"account_id"`
	Action    string    `json:"action"`
	Reviewer  string    `json:"reviewer"`
	Reason    string    `json:"reason"`
	CreatedAt time.Time `json:"created_at"`
}

// ListFrozenAccounts returns every disabled Vibe funding account together with
// any conflicting attempt evidence linked through vibe_reservations.
func (s *Store) ListFrozenAccounts(ctx context.Context) ([]FrozenAccount, error) {
	rows, err := s.DB.Query(ctx, `SELECT id,balance,held FROM vibe_accounts WHERE disabled=true ORDER BY id`)
	if err != nil {
		return nil, err
	}
	accounts := []FrozenAccount{}
	index := map[string]int{}
	for rows.Next() {
		var a FrozenAccount
		if err = rows.Scan(&a.AccountID, &a.Balance, &a.Held); err != nil {
			rows.Close()
			return nil, err
		}
		a.Conflicts = []ConflictAttempt{}
		index[a.AccountID] = len(accounts)
		accounts = append(accounts, a)
	}
	if err = rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()
	if len(accounts) == 0 {
		return accounts, nil
	}

	crows, err := s.DB.Query(ctx, `SELECT r.account_id,a.id,a.operation_id,o.session_id,a.model,a.state,a.max_cost,a.actual_cost,a.reconciliation_evidence,a.created_at,a.completed_at
 FROM vibe_reservations r
 JOIN vibe_accounts acc ON acc.id=r.account_id AND acc.disabled=true
 JOIN vibe_operations o ON o.id=r.operation_id
 JOIN vibe_attempts a ON a.operation_id=r.operation_id
 WHERE a.reconciliation_evidence->>'conflict'='true'
 ORDER BY r.account_id,a.created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer crows.Close()
	for crows.Next() {
		var accountID string
		var c ConflictAttempt
		var evidence []byte
		if err = crows.Scan(&accountID, &c.AttemptID, &c.OperationID, &c.SessionID, &c.Model, &c.State, &c.MaxCost, &c.ActualCost, &evidence, &c.CreatedAt, &c.CompletedAt); err != nil {
			return nil, err
		}
		c.Evidence = append(json.RawMessage(nil), evidence...)
		if i, ok := index[accountID]; ok {
			accounts[i].Conflicts = append(accounts[i].Conflicts, c)
		}
	}
	return accounts, crows.Err()
}

// UnfreezeAccount guards the disabled->enabled transition in SQL and records
// who reviewed the freeze and why in vibe_account_reviews.
func (s *Store) UnfreezeAccount(ctx context.Context, accountID, reviewer, reason string) (AccountReview, error) {
	accountID = strings.TrimSpace(accountID)
	reviewer = strings.TrimSpace(reviewer)
	reason = strings.TrimSpace(reason)
	if accountID == "" {
		return AccountReview{}, fault("invalid_review", "Account ID is required.")
	}
	if reviewer == "" || len(reviewer) > 256 {
		return AccountReview{}, fault("invalid_review", "Reviewer must be between 1 and 256 characters.")
	}
	if reason == "" || len(reason) > 2000 {
		return AccountReview{}, fault("invalid_review", "Reason must be between 1 and 2000 characters.")
	}
	review := AccountReview{
		ID:        uuid.New(),
		AccountID: accountID,
		Action:    "unfreeze",
		Reviewer:  reviewer,
		Reason:    reason,
	}
	err := s.transaction(ctx, func(ctx context.Context, tx pgx.Tx) error {
		if err := lockFunding(ctx, tx, []string{accountID}); err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return fault("account_not_found", "Funding account not found.")
			}
			return err
		}
		tag, err := tx.Exec(ctx, `UPDATE vibe_accounts SET disabled=false WHERE id=$1 AND disabled=true`, accountID)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return fault("account_not_frozen", "Funding account is not frozen.")
		}
		return tx.QueryRow(ctx, `INSERT INTO vibe_account_reviews(id,account_id,action,reviewer,reason) VALUES($1,$2,$3,$4,$5) RETURNING created_at`,
			review.ID, review.AccountID, review.Action, review.Reviewer, review.Reason).Scan(&review.CreatedAt)
	})
	if err != nil {
		return AccountReview{}, err
	}
	return review, nil
}

// ListAccountReviews returns the unfreeze audit history for one funding account.
func (s *Store) ListAccountReviews(ctx context.Context, accountID string) ([]AccountReview, error) {
	rows, err := s.DB.Query(ctx, `SELECT id,account_id,action,reviewer,reason,created_at FROM vibe_account_reviews WHERE account_id=$1 ORDER BY created_at DESC`, accountID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	reviews := []AccountReview{}
	for rows.Next() {
		var r AccountReview
		if err = rows.Scan(&r.ID, &r.AccountID, &r.Action, &r.Reviewer, &r.Reason, &r.CreatedAt); err != nil {
			return nil, err
		}
		reviews = append(reviews, r)
	}
	return reviews, rows.Err()
}
