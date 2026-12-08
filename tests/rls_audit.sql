-- Security configuration audit for the database. Read-only. Every list in the result should be empty,
-- except bucket_limits (should show the private bucket with its type and size limits) and the three
-- harmless helper functions (set_updated_at, normalize_phone) in rpc_functions_callable_by_anon.
select jsonb_pretty(jsonb_build_object(
  'tables_without_rls', (select coalesce(jsonb_agg(c.relname), '[]') from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'rls_tables_without_any_policy', (select coalesce(jsonb_agg(c.relname), '[]') from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  'policies_that_are_always_true', (select coalesce(jsonb_agg(tablename || '.' || policyname), '[]') from pg_policies where schemaname = 'public' and (qual = 'true' or with_check = 'true')),
  'policies_granted_to_anon_or_public', (select coalesce(jsonb_agg(tablename || '.' || policyname), '[]') from pg_policies where schemaname in ('public', 'storage') and roles && array['anon', 'public']::name[]),
  'policies_not_scoped_to_the_user', (select coalesce(jsonb_agg(tablename || '.' || policyname), '[]') from pg_policies where schemaname = 'public' and tablename <> 'profiles' and coalesce(qual, '') not like '%user_id = ( SELECT auth.uid()%' and cmd <> 'INSERT'),
  'public_storage_buckets', (select coalesce(jsonb_agg(id), '[]') from storage.buckets where public),
  'bucket_limits', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'max_bytes', file_size_limit, 'types', allowed_mime_types)), '[]') from storage.buckets),
  'security_definer_functions_callable_by_clients', (select coalesce(jsonb_agg(p.proname), '[]') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
  'rpc_functions_callable_by_anon', (select coalesce(jsonb_agg(p.proname), '[]') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute'))
)) as audit;
