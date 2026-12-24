-- +goose Up
CREATE TABLE vibe_account_reviews (
 id uuid PRIMARY KEY,
 account_id text NOT NULL REFERENCES vibe_accounts(id),
 action text NOT NULL CHECK (action IN ('unfreeze')),
 reviewer text NOT NULL CHECK (length(btrim(reviewer)) > 0 AND length(reviewer) <= 256),
 reason text NOT NULL CHECK (length(btrim(reason)) > 0 AND length(reason) <= 2000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vibe_account_reviews_account_idx ON vibe_account_reviews(account_id, created_at DESC);

-- +goose Down
DROP TABLE IF EXISTS vibe_account_reviews;
