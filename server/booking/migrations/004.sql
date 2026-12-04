BEGIN;
ALTER TABLE aq_bookings ADD COLUMN IF NOT EXISTS booking_no bigint GENERATED ALWAYS AS IDENTITY;
CREATE UNIQUE INDEX IF NOT EXISTS aq_booking_number ON aq_bookings(booking_no);
ALTER TABLE aq_guests ADD COLUMN IF NOT EXISTS guest_no bigint GENERATED ALWAYS AS IDENTITY;
CREATE UNIQUE INDEX IF NOT EXISTS aq_guest_number ON aq_guests(guest_no);
CREATE TABLE IF NOT EXISTS aq_avs_settings(singleton boolean PRIMARY KEY CHECK(singleton), test_identifier text NOT NULL);
INSERT INTO aq_booking_schema(version) VALUES(4) ON CONFLICT DO NOTHING;
COMMIT;
