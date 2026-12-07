BEGIN;
CREATE TABLE IF NOT EXISTS aq_guests(id uuid PRIMARY KEY);
ALTER TABLE aq_bookings ADD COLUMN IF NOT EXISTS guest_id uuid REFERENCES aq_guests;
CREATE TABLE IF NOT EXISTS aq_travellers(
 booking_id uuid REFERENCES aq_bookings, ordinal integer NOT NULL,
 first_name text NOT NULL,last_name text NOT NULL,birth_date date NOT NULL,
 PRIMARY KEY(booking_id,ordinal)
);
CREATE TABLE IF NOT EXISTS aq_guest_cards(
 booking_id uuid PRIMARY KEY REFERENCES aq_bookings, choice text NOT NULL CHECK(choice IN ('digital','paper')),
 consent_version text,consented_at timestamptz,
 CHECK((choice='digital' AND consent_version IS NOT NULL AND consented_at IS NOT NULL)
 OR (choice='paper' AND consent_version IS NULL AND consented_at IS NULL))
);
CREATE TABLE IF NOT EXISTS aq_stay_nights(apartment text,night date,booking_id uuid NOT NULL REFERENCES aq_bookings,PRIMARY KEY(apartment,night));
INSERT INTO aq_stay_nights SELECT 'saphir',n::date,b.id FROM aq_pilot_slots s JOIN aq_bookings b ON b.id=s.booking_id JOIN aq_quotes q ON q.id=b.quote_id
 CROSS JOIN LATERAL generate_series((q.document->'selection'->>'arrival')::date,(q.document->'selection'->>'departure')::date-1,interval '1 day') n ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS aq_guest_sessions(token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL);
ALTER TABLE aq_quotes ADD COLUMN IF NOT EXISTS owner_hash text REFERENCES aq_guest_sessions;
CREATE TABLE IF NOT EXISTS aq_work_items(booking_id uuid PRIMARY KEY REFERENCES aq_bookings, invoice text NOT NULL DEFAULT '',invoice_done boolean NOT NULL DEFAULT false,cards_done boolean NOT NULL DEFAULT false,information_sent boolean NOT NULL DEFAULT false,note text NOT NULL DEFAULT '',revision integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS aq_receipts(id uuid PRIMARY KEY,booking_id uuid NOT NULL REFERENCES aq_bookings,amount_cents integer NOT NULL CHECK(amount_cents<>0),paid_on date NOT NULL,reason text NOT NULL,recorded_at timestamptz NOT NULL DEFAULT now());
INSERT INTO aq_booking_schema(version) VALUES(2) ON CONFLICT DO NOTHING;
COMMIT;
