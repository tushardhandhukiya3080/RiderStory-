-- Apply with a dedicated owner in a private PostgreSQL database.
BEGIN;
CREATE SCHEMA IF NOT EXISTS rental;
REVOKE ALL ON SCHEMA rental FROM PUBLIC;
SET LOCAL search_path TO rental, pg_catalog;
DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='rs_member') THEN CREATE ROLE rs_member NOLOGIN; END IF; END $$;
GRANT rs_member TO CURRENT_USER;
GRANT USAGE ON SCHEMA rental TO rs_member;
CREATE TABLE IF NOT EXISTS customers(
 id text PRIMARY KEY, mobile text UNIQUE NOT NULL, verified boolean NOT NULL DEFAULT true,
 name text NOT NULL, email text NOT NULL DEFAULT '', email_verified boolean DEFAULT false,
 google_id text UNIQUE, city text NOT NULL, method text NOT NULL,
 marketing jsonb NOT NULL DEFAULT '[]', notice text NOT NULL DEFAULT 'rental-v1',
 status text NOT NULL DEFAULT 'Active', saved jsonb NOT NULL DEFAULT '[]',
 created timestamptz DEFAULT now(), last_login timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS sessions(
 token text PRIMARY KEY, customer text REFERENCES customers ON DELETE CASCADE, staff text, role text NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS challenges(
 id text PRIMARY KEY, mobile text, digest text NOT NULL, tries integer DEFAULT 0,
 expires timestamptz NOT NULL, created timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS otp_mobile ON challenges(mobile,created);
CREATE TABLE IF NOT EXISTS limits(bucket text PRIMARY KEY, hits integer DEFAULT 1, expires timestamptz);
CREATE TABLE IF NOT EXISTS bookings(
 id text PRIMARY KEY, customer text NOT NULL REFERENCES customers, car text NOT NULL, trip jsonb NOT NULL,
 minutes integer NOT NULL, amount numeric(12,2), status text NOT NULL DEFAULT 'Draft', step text NOT NULL, fingerprint text NOT NULL,
 created timestamptz DEFAULT now(), updated timestamptz DEFAULT now(), submitted timestamptz, terms text, UNIQUE(customer,fingerprint));
CREATE TABLE IF NOT EXISTS leads(
 id text PRIMARY KEY, request_key text UNIQUE NOT NULL, customer text REFERENCES customers,
 booking text UNIQUE REFERENCES bookings, source text NOT NULL, name text NOT NULL, mobile text NOT NULL,
 email text DEFAULT '', city text, car text, trip jsonb, details text DEFAULT '',
 status text NOT NULL DEFAULT 'New Lead', assigned text DEFAULT '', followup date,
 notes text NOT NULL DEFAULT '', channels jsonb NOT NULL, marketing jsonb NOT NULL DEFAULT '[]',
 campaign text DEFAULT '', visitor text, notice text NOT NULL DEFAULT 'rental-v1',
 created timestamptz DEFAULT now(), updated timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS lead_history ON leads(customer,created);
CREATE INDEX IF NOT EXISTS lead_tasks ON leads(status,followup);
CREATE TABLE IF NOT EXISTS events(
 visitor text NOT NULL,event text NOT NULL, page text NOT NULL,source text,campaign text,medium text,detail text,
 created timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS event_by_session ON events(visitor,created);
CREATE TABLE IF NOT EXISTS audit(actor text NOT NULL, action text NOT NULL, target text, created timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS preferences(key text PRIMARY KEY,value jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS outbox(id text PRIMARY KEY, ref text, channel text,status text DEFAULT 'Queued',attempts integer DEFAULT 0,updated timestamptz DEFAULT now());
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS own_profile ON customers;
CREATE POLICY own_profile ON customers TO rs_member USING(id=current_setting('rental.identity',true)) WITH CHECK(id=current_setting('rental.identity',true));
DROP POLICY IF EXISTS own_rentals ON bookings;
CREATE POLICY own_rentals ON bookings TO rs_member USING(customer=current_setting('rental.identity',true)) WITH CHECK(customer=current_setting('rental.identity',true));
DROP POLICY IF EXISTS own_leads ON leads;
CREATE POLICY own_leads ON leads FOR INSERT TO rs_member WITH CHECK(customer=current_setting('rental.identity',true));
GRANT SELECT, UPDATE(name,email,email_verified,city,marketing,status,saved) ON customers TO rs_member;
GRANT SELECT,INSERT,UPDATE(minutes,step,status,submitted,terms,updated,trip) ON bookings TO rs_member;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['sessions','limits','challenges','audit','preferences','outbox','events'] LOOP EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t); END LOOP; END $$;
COMMIT;
