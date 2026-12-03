BEGIN;
ALTER TABLE aq_work_items ADD COLUMN IF NOT EXISTS external_customer text NOT NULL DEFAULT '';
ALTER TABLE aq_work_items ADD COLUMN IF NOT EXISTS customer_export_at timestamptz;
INSERT INTO aq_booking_schema(version) VALUES(3) ON CONFLICT DO NOTHING;
COMMIT;
