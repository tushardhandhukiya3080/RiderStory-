BEGIN;
SET LOCAL search_path TO rental,pg_catalog;
CREATE TABLE IF NOT EXISTS seo_pages(slug text PRIMARY KEY,draft jsonb NOT NULL,live jsonb,stage text NOT NULL,version int DEFAULT 1,updated timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS seo_content_reviews(slug text,actor text,stage text,changed timestamptz DEFAULT now(),snapshot jsonb);
CREATE TABLE IF NOT EXISTS seo_records(collection text,key text,data jsonb,updated timestamptz DEFAULT now(),primary key(collection,key));
CREATE TABLE IF NOT EXISTS seo_search(day date,query text,page text,clicks int,impressions int,position real,primary key(day,query,page));
CREATE INDEX IF NOT EXISTS seo_event_attribution ON events(visitor,created);
CREATE INDEX IF NOT EXISTS seo_lead_attribution ON leads(visitor,created);
ALTER TABLE seo_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE seo_content_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE seo_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE seo_search ENABLE ROW LEVEL SECURITY;
COMMIT;

ALTER TABLE rental.events ADD COLUMN IF NOT EXISTS conversion text;CREATE UNIQUE INDEX IF NOT EXISTS seo_single_conversion ON rental.events(conversion);
