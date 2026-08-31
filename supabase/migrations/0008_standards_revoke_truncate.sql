-- Closes the one way an append-only table could still be emptied.
--
-- 0007 granted no UPDATE and no DELETE, and turned on FORCE ROW LEVEL
-- SECURITY. Checking the result showed service_role still holding TRUNCATE,
-- inherited from the schema's default privileges rather than granted here.
--
-- TRUNCATE is not subject to row level security. It ignores policies entirely,
-- takes no WHERE clause, and removes every row at once — which is DELETE with
-- a different name and a worse blast radius. On a table whose entire purpose
-- is to be an unedited record (K4), that privilege has no legitimate use.

revoke truncate on table public.standards_reviews from service_role;
revoke truncate on table public.standards_findings from service_role;

-- anon and authenticated never had it; revoked anyway so this migration states
-- the whole rule rather than the half that happened to be untrue today.
revoke truncate on table public.standards_reviews from anon, authenticated;
revoke truncate on table public.standards_findings from anon, authenticated;
