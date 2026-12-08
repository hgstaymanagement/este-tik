-- Stage 6: append-only audit trail for sensitive actions (exports). The app can add and read rows, never edit or delete them.
-- Records the action and counts only, never personal data.
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  action text not null check (char_length(action) <= 60),
  detail text check (char_length(detail) <= 300),
  created_at timestamptz not null default now()
);
create index on public.audit_events (user_id, created_at desc);
alter table public.audit_events enable row level security;
create policy "read own audit events" on public.audit_events for select to authenticated using (user_id = (select auth.uid()));
create policy "add own audit events" on public.audit_events for insert to authenticated with check (user_id = (select auth.uid()));
