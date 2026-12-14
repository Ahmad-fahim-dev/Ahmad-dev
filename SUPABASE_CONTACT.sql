-- ==========================================
-- CONTACT FORM TABLE (one-time setup)
-- ==========================================
-- The portfolio contact form (index.html) posts to the Express route
-- POST /api/contact, which stores messages in this table.
--
-- HOW TO ACTIVATE (one step):
--   1. Supabase Dashboard -> SQL Editor -> paste this file -> Run.
--      (Requires the uuid-ossp extension: already enabled by
--      SUPABASE_SCHEMA.sql; the CREATE EXTENSION below is a safe no-op.)
--
-- After this runs, the contact form on https://ahmad-dev-two.vercel.app
-- is live: every submission is stored here. Read messages in
-- Table Editor -> contact_messages (the service role / dashboard
-- bypasses RLS, so you can read them there even though the anon key
-- cannot).

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

-- anon (the public client used by the API route) may only INSERT;
-- SELECT/UPDATE/DELETE stay blocked for anon, so nobody can scrape
-- messages back out. Re-running this file is safe.
DROP POLICY IF EXISTS "anon can insert contact messages" ON contact_messages;
CREATE POLICY "anon can insert contact messages"
  ON contact_messages FOR INSERT
  TO anon
  WITH CHECK (true);
