BEGIN;
ALTER TABLE rental.customers ADD COLUMN IF NOT EXISTS firebase_uid text UNIQUE;
ALTER TABLE rental.customers ADD COLUMN IF NOT EXISTS profile_image text;
ALTER TABLE rental.customers ADD COLUMN IF NOT EXISTS accepted_terms_at timestamptz;
ALTER TABLE rental.sessions ADD COLUMN IF NOT EXISTS firebase_uid text;
ALTER TABLE rental.sessions ADD COLUMN IF NOT EXISTS auth_time bigint;
COMMIT;
