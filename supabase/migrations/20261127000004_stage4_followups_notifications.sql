-- Stage 4: reminder settings, delivery tracking, and the scheduled reminder generator.
alter table public.follow_ups add column rescheduled_count int not null default 0;
alter table public.profiles
  add column email_reminders_enabled boolean not null default true,
  add column reminder_email text;
alter table public.notifications
  add column recipient text,
  add column attempts int not null default 0;
create index on public.notifications (channel, status);

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Creates (never duplicates) in-app notices and one daily digest per user. Runs hourly from pg_cron.
-- Times are UTC in storage; "today" and the reminder window are Asia/Manila.
create or replace function public.generate_reminders(p_now timestamptz default now())
returns int language plpgsql security definer set search_path = '' as $$
declare
  u record; made int := 0; got int; local_ts timestamp; today date; day_start timestamptz; day_end timestamptz;
  n_over int; n_today int; l_over text; l_today text; body text; subj text; k text;
begin
  -- 1. One in-app notice each time a follow-up becomes overdue (a reschedule makes a new due time, so a new notice).
  insert into public.notifications (user_id, follow_up_id, channel, kind, title, body, status, sent_at, dedupe_key)
  select f.user_id, f.id, 'in_app', 'overdue', 'Overdue: ' || f.title,
         c.full_name || ' was due ' || to_char(f.due_at at time zone 'Asia/Manila', 'Dy DD Mon, HH12:MI AM'),
         'sent', p_now, 'overdue:' || f.id || ':' || extract(epoch from f.due_at)::bigint
  from public.follow_ups f join public.contacts c on c.id = f.contact_id
  where f.status = 'pending' and f.due_at < p_now
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics got = row_count; made := made + got;

  -- 2. Daily digest, created in the 3 hours after each user's reminder time.
  local_ts := p_now at time zone 'Asia/Manila';
  today := local_ts::date;
  day_start := today::timestamp at time zone 'Asia/Manila';
  day_end := day_start + interval '1 day';
  for u in select id, coalesce(nullif(reminder_email, ''), email) as addr, daily_reminder_time as t, email_reminders_enabled as en from public.profiles loop
    if extract(epoch from (local_ts::time - u.t)) < 0 or extract(epoch from (local_ts::time - u.t)) >= 10800 then continue; end if;

    select count(*) into n_over from public.follow_ups where user_id = u.id and status = 'pending' and due_at < p_now;
    select count(*) into n_today from public.follow_ups where user_id = u.id and status = 'pending' and due_at >= p_now and due_at < day_end;
    if n_over + n_today = 0 then continue; end if;

    select string_agg(line, E'\n' order by due_at) into l_over from (
      select f.due_at, '- ' || c.full_name || ': ' || f.title || ' (was due ' || to_char(f.due_at at time zone 'Asia/Manila', 'Dy DD Mon, HH12:MI AM') || ')' as line
      from public.follow_ups f join public.contacts c on c.id = f.contact_id
      where f.user_id = u.id and f.status = 'pending' and f.due_at < p_now order by f.due_at limit 15) s;
    select string_agg(line, E'\n' order by due_at) into l_today from (
      select f.due_at, '- ' || c.full_name || ': ' || f.title || ' (' || to_char(f.due_at at time zone 'Asia/Manila', 'HH12:MI AM') || ')' as line
      from public.follow_ups f join public.contacts c on c.id = f.contact_id
      where f.user_id = u.id and f.status = 'pending' and f.due_at >= p_now and f.due_at < day_end order by f.due_at limit 15) s;

    subj := 'Estate-Tik: ' || n_over || ' overdue, ' || n_today || ' due today';
    body := case when n_over > 0 then 'Overdue (' || n_over || E'):\n' || l_over || E'\n\n' else '' end
         || case when n_today > 0 then 'Due today (' || n_today || E'):\n' || l_today else '' end;
    k := to_char(today, 'YYYY-MM-DD');

    insert into public.notifications (user_id, channel, kind, title, body, status, sent_at, dedupe_key)
    values (u.id, 'in_app', 'digest', subj, body, 'sent', p_now, 'digest:in:' || k) on conflict (user_id, dedupe_key) do nothing;
    get diagnostics got = row_count; made := made + got;

    if u.en and u.addr is not null then
      insert into public.notifications (user_id, channel, kind, title, body, status, recipient, dedupe_key)
      values (u.id, 'email', 'digest', subj, body, 'pending', u.addr, 'digest:email:' || k) on conflict (user_id, dedupe_key) do nothing;
      get diagnostics got = row_count; made := made + got;
    end if;
  end loop;
  return made;
end $$;
revoke execute on function public.generate_reminders(timestamptz) from public, anon, authenticated;

select cron.schedule('estate-tik-generate-reminders', '0 * * * *', $cron$select public.generate_reminders()$cron$);
