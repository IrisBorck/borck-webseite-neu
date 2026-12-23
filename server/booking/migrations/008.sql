-- New guest offers only. Never assign today's account to historical receipts.
BEGIN;
CREATE TABLE IF NOT EXISTS aq_guest_bank_bindings (
 quote_id uuid PRIMARY KEY REFERENCES aq_guest_mail_quotes(quote_id) ON DELETE CASCADE,
 bank_version integer NOT NULL REFERENCES aq_bank_revisions(version)
);
CREATE OR REPLACE FUNCTION aq_keep_bank_binding() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'immutable_guest_payment_reference';
END $$;
CREATE OR REPLACE TRIGGER aq_binding_immutable BEFORE UPDATE ON aq_guest_bank_bindings
 FOR EACH ROW EXECUTE FUNCTION aq_keep_bank_binding();
INSERT INTO aq_booking_schema(version) VALUES(8) ON CONFLICT DO NOTHING;
COMMIT;
