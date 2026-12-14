BEGIN;
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM aq_booking_schema WHERE version=5) THEN
  ALTER TABLE aq_bookings DROP CONSTRAINT aq_bookings_state_check;
  ALTER TABLE aq_bookings ADD CONSTRAINT aq_bookings_state_check CHECK (
    state IN ('checking','submitting','uncertain','review','confirmed','rejected','price_changed')
    OR (state IN ('cancel_review','cancelled') AND reservation_id IS NOT NULL AND create_attempts=1)
  );
  ALTER TABLE aq_bookings ADD COLUMN pilot_marker uuid UNIQUE;
  INSERT INTO aq_booking_schema(version) VALUES(5);
 END IF;
END $$;
COMMIT;
