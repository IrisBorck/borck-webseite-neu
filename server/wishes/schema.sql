CREATE TABLE IF NOT EXISTS aq_wishes (
 id uuid PRIMARY KEY, apartment text NOT NULL, journey jsonb NOT NULL,
 email text NOT NULL, owner_hash text NOT NULL, consent_at timestamptz NOT NULL,
 confirmed_at timestamptz, expires_at timestamptz NOT NULL,
 confirm_hash text, cancel_hash text NOT NULL,
 UNIQUE(apartment,journey,email)
);
-- Private simulated mailbox. Never connected to SMTP.
CREATE TABLE IF NOT EXISTS aq_wish_test_mail (
 id uuid PRIMARY KEY, wish_id uuid NOT NULL, owner_hash text NOT NULL,
 kind text NOT NULL, message jsonb NOT NULL, expires_at timestamptz NOT NULL,
 UNIQUE(wish_id,kind)
);
CREATE TABLE IF NOT EXISTS aq_wish_delivery (
 wish_id uuid NOT NULL REFERENCES aq_wishes(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('confirm','available')), message jsonb NOT NULL,
 last_checked timestamptz,
 state text NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','sending','uncertain')),
 PRIMARY KEY(wish_id,kind)
);
