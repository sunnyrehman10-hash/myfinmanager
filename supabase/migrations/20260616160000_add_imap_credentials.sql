
/*
# IMAP Sync: Credentials Storage + Email Import Log

Adds infrastructure for IMAP integration (replaces Gmail OAuth).

## New Tables

### imap_credentials
Stores user's IMAP credentials (email + app password).
- One row per user (upsert on connect/reconnect).
- `imap_email`: the email address.
- `imap_password`: encrypted app password.
- `imap_host`: IMAP server host (e.g., imap.gmail.com).
- `imap_port`: IMAP server port (default 993 for SSL).
- `connected_at`: when the user first connected.

### imap_sync_log
Audit trail of every sync run.
- `synced_at`: when the sync happened.
- `emails_found`: how many matching emails were found.
- `transactions_imported`: how many new transactions were created.
- `error`: error message if the sync failed.

## Security
- RLS enabled on both tables, owner-scoped to auth.uid() = user_id.
*/

CREATE TABLE IF NOT EXISTS imap_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  imap_email text NOT NULL,
  imap_password text NOT NULL,
  imap_host text NOT NULL DEFAULT 'imap.gmail.com',
  imap_port integer NOT NULL DEFAULT 993,
  connected_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE imap_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_imap_credentials" ON imap_credentials;
CREATE POLICY "select_own_imap_credentials" ON imap_credentials FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_imap_credentials" ON imap_credentials;
CREATE POLICY "insert_own_imap_credentials" ON imap_credentials FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_imap_credentials" ON imap_credentials;
CREATE POLICY "update_own_imap_credentials" ON imap_credentials FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_imap_credentials" ON imap_credentials;
CREATE POLICY "delete_own_imap_credentials" ON imap_credentials FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS imap_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  synced_at timestamptz DEFAULT now(),
  emails_found integer NOT NULL DEFAULT 0,
  transactions_imported integer NOT NULL DEFAULT 0,
  error text
);

CREATE INDEX IF NOT EXISTS imap_sync_log_user_time ON imap_sync_log(user_id, synced_at DESC);

ALTER TABLE imap_sync_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_imap_sync_log" ON imap_sync_log;
CREATE POLICY "select_own_imap_sync_log" ON imap_sync_log FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_imap_sync_log" ON imap_sync_log;
CREATE POLICY "insert_own_imap_sync_log" ON imap_sync_log FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_imap_sync_log" ON imap_sync_log;
CREATE POLICY "delete_own_imap_sync_log" ON imap_sync_log FOR DELETE TO authenticated USING (auth.uid() = user_id);
