-- Apply once in the production project's Supabase SQL Editor, before deploying.
-- Use the database role from the API's DATABASE_URL username. For a pooler
-- username such as prisma.<project-ref>, enter prisma.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '20s';
SET LOCAL mutual.api_db_role = 'postgres';

ALTER TABLE public.reports ADD COLUMN evidence TEXT;

ALTER TABLE public.messages
  ADD COLUMN encrypted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN evidence_commitment TEXT,
  ADD COLUMN expires_at TIMESTAMP(3),
  ADD COLUMN legacy_evidence TEXT,
  ADD COLUMN view_once BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN viewed_at TIMESTAMP(3);

CREATE TABLE public.chat_devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  session_id TEXT,
  public_key TEXT NOT NULL,
  CONSTRAINT chat_devices_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chat_devices_session_id_fkey
    FOREIGN KEY (session_id) REFERENCES public.chat_sessions(id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX chat_devices_user_id_session_id_idx ON public.chat_devices(user_id, session_id);
CREATE INDEX messages_expires_at_idx ON public.messages(expires_at);

ALTER TABLE public.chat_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.chat_devices FROM PUBLIC;

DO $$
DECLARE
  api_role name := current_setting('mutual.api_db_role');
  data_api_role name;
BEGIN
  IF api_role IN ('anon', 'authenticated', 'service_role')
     OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role AND rolcanlogin) THEN
    RAISE EXCEPTION 'Set mutual.api_db_role to the login role used by the Prisma API.';
  END IF;

  FOR data_api_role IN
    SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role')
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.chat_devices FROM %I', data_api_role);
  END LOOP;

  EXECUTE format('GRANT SELECT, INSERT, UPDATE ON TABLE public.chat_devices TO %I', api_role);
  EXECUTE format(
    'CREATE POLICY chat_devices_backend ON public.chat_devices FOR ALL TO %I USING (true) WITH CHECK (true)',
    api_role
  );
END
$$;
COMMIT;
