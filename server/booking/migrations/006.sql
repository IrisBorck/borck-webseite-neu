-- Only for the new guest service. No existing pilot data is scheduled for delivery.
BEGIN;
ALTER TABLE aq_guest_sessions ADD COLUMN IF NOT EXISTS active_guest_quote uuid;
CREATE TABLE IF NOT EXISTS aq_guest_mail_quotes (
  quote_id uuid PRIMARY KEY REFERENCES aq_quotes(id) ON DELETE CASCADE,
  sample boolean NOT NULL,
  mode text NOT NULL CHECK(mode IN ('link','separate'))
);
-- A crash must stop a second search until the interrupted job is reviewed.
CREATE TABLE IF NOT EXISTS aq_guest_checks (
  booking_id uuid PRIMARY KEY REFERENCES aq_bookings(id),
  token uuid NOT NULL UNIQUE,
  started_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE aq_guest_mail_quotes ADD COLUMN IF NOT EXISTS recovery_reads integer NOT NULL DEFAULT 0
  CHECK (recovery_reads BETWEEN 0 AND 3);
ALTER TABLE aq_guest_mail_quotes ADD COLUMN IF NOT EXISTS last_read timestamptz;
CREATE TABLE IF NOT EXISTS aq_guest_mail (
  booking_id uuid PRIMARY KEY REFERENCES aq_bookings(id),
  state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','awaiting_link','dispatching','accepted','uncertain')),
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts IN (0,1)),
  link_reads integer NOT NULL DEFAULT 0 CHECK(link_reads BETWEEN 0 AND 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK((attempts=0 AND state IN ('queued','awaiting_link')) OR
        (attempts=1 AND state IN ('dispatching','accepted','uncertain')))
);
ALTER TABLE aq_guest_mail ADD COLUMN IF NOT EXISTS message_digest text;
-- The confirmation and its outgoing job commit together, also on later reconciliation.
CREATE OR REPLACE FUNCTION aq_queue_guest_mail() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.state='confirmed' AND OLD.state IS DISTINCT FROM NEW.state
    AND NEW.reason IS NULL AND NEW.pilot_marker IS NULL AND NEW.create_attempts=1
    AND NEW.guest_id IS NOT NULL AND NEW.reservation_id>0 THEN
   INSERT INTO aq_guest_mail(booking_id)
     SELECT NEW.id FROM aq_guest_mail_quotes WHERE quote_id=NEW.quote_id
     ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER aq_guest_mail_confirm AFTER UPDATE OF state ON aq_bookings
 FOR EACH ROW EXECUTE FUNCTION aq_queue_guest_mail();
INSERT INTO aq_booking_schema(version) VALUES(6) ON CONFLICT DO NOTHING;
COMMIT;
