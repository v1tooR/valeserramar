ALTER TABLE vsm.accounts
  ADD COLUMN IF NOT EXISTS google_subject text,
  ADD COLUMN IF NOT EXISTS advertiser_terms_version text,
  ADD COLUMN IF NOT EXISTS advertiser_terms_accepted_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS accounts_google_subject
  ON vsm.accounts (google_subject) WHERE google_subject IS NOT NULL;

CREATE TABLE IF NOT EXISTS vsm.google_auth_attempts (
  state_hash text PRIMARY KEY,
  challenge text NOT NULL,
  nonce text NOT NULL,
  google_verifier text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('login', 'register', 'delete')),
  account_id uuid REFERENCES vsm.accounts(id) ON DELETE CASCADE,
  advertiser_terms_version text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verifying', 'ready', 'cancelled', 'failed')),
  identity jsonb,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '10 minutes'
);

CREATE INDEX IF NOT EXISTS google_auth_attempts_expires
  ON vsm.google_auth_attempts (expires_at);
