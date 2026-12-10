-- Return all dashboard counters in one RLS-respecting query. This avoids eight
-- separate PostgREST requests and their repeated authentication overhead.
create or replace function public.dashboard_counts(
  p_now timestamptz,
  p_today_start timestamptz,
  p_today_end timestamptz
)
returns table (
  contacts bigint,
  leads bigint,
  properties bigint,
  matches bigint,
  overdue bigint,
  due_today bigint,
  viewings bigint,
  closed bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select count(*) from public.contacts where archived_at is null),
    (select count(*) from public.contacts where status in ('New', 'Contacted', 'Qualified', 'Active')),
    (select count(*) from public.properties where archived_at is null and listing_status in ('Available', 'Reserved', 'Under Negotiation')),
    (select count(*) from public.property_matches where status = 'suggested'),
    (select count(*) from public.follow_ups where status = 'pending' and due_at < p_now),
    (select count(*) from public.follow_ups where status = 'pending' and due_at >= p_today_start and due_at < p_today_end),
    (select count(*) from public.viewings where status = 'scheduled' and scheduled_at >= p_now),
    (select count(*) from public.deals where stage in ('Closed Won', 'Move-in / Closed Won'));
$$;

revoke execute on function public.dashboard_counts(timestamptz, timestamptz, timestamptz) from public, anon;
grant execute on function public.dashboard_counts(timestamptz, timestamptz, timestamptz) to authenticated;

-- The dashboard only needs the most recent change for each active deal. Keep
-- this lookup indexed and avoid transferring an arbitrary history window.
create index if not exists deal_stage_history_user_deal_changed_at_idx
  on public.deal_stage_history (user_id, deal_id, changed_at desc);

create or replace function public.dashboard_active_deal_history(p_deal_ids uuid[])
returns table (deal_id uuid, changed_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (deal_id) deal_id, changed_at
  from public.deal_stage_history
  where deal_id = any (p_deal_ids)
  order by deal_id, changed_at desc;
$$;

revoke execute on function public.dashboard_active_deal_history(uuid[]) from public, anon;
grant execute on function public.dashboard_active_deal_history(uuid[]) to authenticated;
