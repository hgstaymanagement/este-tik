-- Stage 5: deal fields, valid stages per pipeline, guaranteed stage history, and viewings.
create sequence public.deal_ref_seq;
alter table public.deals rename column expected_value to deal_amount;
alter table public.deals rename column commission_amount to expected_commission;
alter table public.deals
  add column reference text not null default ('DL-' || lpad(nextval('public.deal_ref_seq')::text, 5, '0')),
  add column expected_closing date,
  add column actual_closing date,
  add column actual_commission numeric(14,2);
alter table public.deals
  add constraint deals_reference_unique unique (user_id, reference),
  add constraint deals_amounts_check check (coalesce(deal_amount, 0) >= 0 and coalesce(expected_commission, 0) >= 0 and coalesce(actual_commission, 0) >= 0),
  add constraint deals_rate_check check (commission_rate is null or commission_rate between 0 and 100),
  add constraint deals_stage_valid check (
    (pipeline = 'sales' and stage in ('New Inquiry','Initial Contact','Qualified Buyer','Property Matching','Property Viewing','Offer / Negotiation','Reservation / Documentation','Closed Won','Closed Lost'))
    or (pipeline = 'lease' and stage in ('New Inquiry','Initial Contact','Qualified Lessee','Property Matching','Property Viewing','Application / Requirements','Lease Negotiation','Contract Signing','Move-in / Closed Won','Closed Lost')));

-- Every stage change is recorded in the database itself, so history cannot be skipped by any code path.
create or replace function public.log_deal_stage() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.deal_stage_history (user_id, deal_id, from_stage, to_stage, note)
  values (new.user_id, new.id, case when tg_op = 'UPDATE' then old.stage end, new.stage, nullif(current_setting('estate_tik.stage_note', true), ''));
  return new;
end $$;
revoke execute on function public.log_deal_stage() from public, anon, authenticated;
create trigger deals_log_stage_ins after insert on public.deals for each row execute function public.log_deal_stage();
create trigger deals_log_stage_upd after update of stage on public.deals for each row when (old.stage is distinct from new.stage) execute function public.log_deal_stage();

-- Moves a deal (as the signed-in user, so row-level security applies). Closing sets the actual closing date, reopening clears it.
create or replace function public.move_deal_stage(p_deal_id uuid, p_stage text, p_note text default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  perform set_config('estate_tik.stage_note', coalesce(left(p_note, 500), ''), true);
  update public.deals set stage = p_stage,
    actual_closing = case when p_stage in ('Closed Won', 'Move-in / Closed Won', 'Closed Lost')
                          then coalesce(actual_closing, (now() at time zone 'Asia/Manila')::date) else null end
  where id = p_deal_id;
  if not found then raise exception 'Deal not found'; end if;
end $$;
revoke execute on function public.move_deal_stage(uuid, text, text) from public, anon;
grant execute on function public.move_deal_stage(uuid, text, text) to authenticated;

create table public.viewings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  requirement_id uuid references public.requirements(id) on delete set null,
  deal_id uuid references public.deals(id) on delete set null,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled','no_show')),
  notes text, feedback text, completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.viewings (user_id, status, scheduled_at);
create index on public.viewings (contact_id);
create index on public.viewings (property_id);
create index on public.viewings (requirement_id);
create index on public.viewings (deal_id);
create trigger set_updated_at before update on public.viewings for each row execute function public.set_updated_at();
alter table public.viewings enable row level security;
create policy "own rows" on public.viewings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
