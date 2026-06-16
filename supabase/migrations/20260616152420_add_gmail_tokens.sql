
/*
# Gmail Sync: Token Storage + Email Import Log

Adds infrastructure for Gmail OAuth integration.

## New Tables

### gmail_tokens
Stores each user's Gmail OAuth credentials (access + refresh tokens).
- One row per user (upsert on connect/reconnect).
- `access_token`: short-lived bearer token for Gmail API calls.
- `refresh_token`: long-lived token used to get new access tokens.
- `token_expiry`: UTC timestamp when the access token expires.
- `email`: the connected Gmail address, shown in the UI.
- `connected_at`: when the user first connected.

### gmail_sync_log
Audit trail of every sync run.
- `synced_at`: when the sync happened.
- `emails_found`: how many matching emails Gmail returned.
- `transactions_imported`: how many new transactions were created.
- `last_history_id`: Gmail historyId from the most recent sync (used for incremental sync).
- `error`: error message if the sync failed.

## Security
- RLS enabled on both tables, owner-scoped to auth.uid() = user_id.
- user_id defaults to auth.uid() so client inserts don't need to pass it.
*/

CREATE TABLE IF NOT EXISTS gmail_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token text NOT NULL,
  refresh_token text,
  token_expiry timestamptz,
  gmail_email text,
  connected_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE gmail_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_gmail_token" ON gmail_tokens;
CREATE POLICY "select_own_gmail_token" ON gmail_tokens FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_gmail_token" ON gmail_tokens;
CREATE POLICY "insert_own_gmail_token" ON gmail_tokens FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_gmail_token" ON gmail_tokens;
CREATE POLICY "update_own_gmail_token" ON gmail_tokens FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_gmail_token" ON gmail_tokens;
CREATE POLICY "delete_own_gmail_token" ON gmail_tokens FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS gmail_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  synced_at timestamptz DEFAULT now(),
  emails_found integer NOT NULL DEFAULT 0,
  transactions_imported integer NOT NULL DEFAULT 0,
  last_history_id text,
  error text
);

CREATE INDEX IF NOT EXISTS gmail_sync_log_user_time ON gmail_sync_log(user_id, synced_at DESC);

ALTER TABLE gmail_sync_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_sync_log" ON gmail_sync_log;
CREATE POLICY "select_own_sync_log" ON gmail_sync_log FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_sync_log" ON gmail_sync_log;
CREATE POLICY "insert_own_sync_log" ON gmail_sync_log FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_sync_log" ON gmail_sync_log;
CREATE POLICY "delete_own_sync_log" ON gmail_sync_log FOR DELETE TO authenticated USING (auth.uid() = user_id);
