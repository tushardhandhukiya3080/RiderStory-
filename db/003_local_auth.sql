CREATE TABLE IF NOT EXISTS rental.customer_passwords (
  customer text PRIMARY KEY REFERENCES rental.customers(id) ON DELETE CASCADE,
  salt text NOT NULL, verifier text NOT NULL
);
ALTER TABLE rental.customer_passwords ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rental.customer_passwords FROM PUBLIC, rs_member;
