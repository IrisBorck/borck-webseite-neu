-- Guest database only. The bank writer gets SELECT and INSERT, the guest
-- service SELECT. Neither service owns this table or its triggers.
BEGIN;
CREATE TABLE IF NOT EXISTS aq_bank_revisions (
  version integer PRIMARY KEY CHECK(version>0),
  nonce bytea NOT NULL UNIQUE CHECK(octet_length(nonce)=12),
  encrypted bytea NOT NULL CHECK(octet_length(encrypted) BETWEEN 1 AND 1024),
  tag bytea NOT NULL CHECK(octet_length(tag)=16),
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON aq_bank_revisions FROM PUBLIC;
CREATE OR REPLACE FUNCTION aq_keep_bank_revisions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'bank_revision_immutable';
END $$;
CREATE OR REPLACE TRIGGER aq_bank_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON aq_bank_revisions
 FOR EACH STATEMENT EXECUTE FUNCTION aq_keep_bank_revisions();
INSERT INTO aq_booking_schema(version) VALUES(7) ON CONFLICT DO NOTHING;
COMMIT;
