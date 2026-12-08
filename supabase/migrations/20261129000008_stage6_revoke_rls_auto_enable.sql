-- Stage 6: a Supabase platform helper (rls_auto_enable) was callable by anonymous and signed-in users.
-- Event triggers do not need the caller to hold EXECUTE, so revoking it is safe; new tables still get RLS automatically.
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
