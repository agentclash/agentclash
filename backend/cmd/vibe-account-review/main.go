package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"time"

	"github.com/agentclash/agentclash/backend/internal/vibe"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	account := flag.String("account", "", "funding account ID to unfreeze; omit to list all frozen accounts and conflict evidence")
	reviewer := flag.String("reviewer", "", "operator identifier recorded in vibe_account_reviews when unfreezing")
	reason := flag.String("reason", "", "audit reason recorded in vibe_account_reviews when unfreezing")
	apply := flag.Bool("apply", false, "unfreeze the named account and write the audit row; default is dry-run")
	flag.Parse()

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		return fmt.Errorf("DATABASE_URL is required")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return fmt.Errorf("database unavailable: %w", err)
	}
	defer db.Close()
	if err := db.Ping(ctx); err != nil {
		return fmt.Errorf("database unavailable: %w", err)
	}

	store := vibe.NewStore(db, vibe.Config{})
	if *account == "" {
		frozen, err := store.ListFrozenAccounts(ctx)
		if err != nil {
			return err
		}
		return json.NewEncoder(os.Stdout).Encode(map[string]any{"frozen_accounts": frozen})
	}
	if !*apply {
		return json.NewEncoder(os.Stdout).Encode(map[string]any{
			"apply":      false,
			"account_id": *account,
			"reviewer":   *reviewer,
			"reason":     *reason,
			"note":       "dry-run only; pass --apply to unfreeze the account and record the review",
		})
	}
	review, err := store.UnfreezeAccount(ctx, *account, *reviewer, *reason)
	if err != nil {
		return err
	}
	return json.NewEncoder(os.Stdout).Encode(map[string]any{"apply": true, "review": review})
}
