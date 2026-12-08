-- Stage 1: core schema, indexes, triggers and row-level security.
-- Already applied to the estate-tik project; kept here for version control.
create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create or replace function public.normalize_phone(p text) returns text language sql immutable set search_path = '' as $$
  select nullif(case when d like '63%' then '0' || substr(d, 3) else d end, '')
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x
$$;

create sequence public.property_ref_seq;
create sequence public.requirement_ref_seq;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, email text,
  timezone text not null default 'Asia/Manila',
  daily_reminder_time time not null default '08:00',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  full_name text not null,
  phone text, phone_normalized text generated always as (public.normalize_phone(phone)) stored,
  email text, email_normalized text generated always as (nullif(lower(btrim(email)), '')) stored,
  whatsapp text, facebook_url text, messenger_url text, viber text, telegram text,
  address text, company text, lead_source text, notes text,
  status text not null default 'New' check (status in ('New','Contacted','Qualified','Active','Inactive','Converted','Archived')),
  archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.contact_roles (
  contact_id uuid not null references public.contacts(id) on delete cascade,
  role text not null check (role in ('Buyer','Seller','Property owner','Lessor / landlord','Lessee / tenant','Investor','Referral partner','Other agent','Other')),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (contact_id, role)
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  listing_ref text not null default ('ET-' || lpad(nextval('public.property_ref_seq')::text, 5, '0')),
  title text not null,
  category text not null check (category in ('Residential','Commercial','Industrial','Agricultural','Vacant Land','Condominium','House and Lot','Townhouse','Apartment','Resort / Beach Property','Other')),
  transaction_type text not null check (transaction_type in ('For Sale','For Lease','For Sale or Lease')),
  address text, province text, city text, barangay text, neighborhood text,
  lot_area_sqm numeric(12,2) check (lot_area_sqm >= 0), floor_area_sqm numeric(12,2) check (floor_area_sqm >= 0),
  bedrooms int check (bedrooms >= 0), bathrooms int check (bathrooms >= 0), parking_slots int check (parking_slots >= 0),
  furnishing text,
  sale_price numeric(14,2) check (sale_price >= 0), monthly_rent numeric(14,2) check (monthly_rent >= 0),
  price_negotiable boolean not null default false,
  description text, inclusions text, amenities text[] not null default '{}',
  attributes jsonb not null default '{}'::jsonb,
  authorization_ref text, authorization_start date, authorization_expiry date,
  listing_status text not null default 'Draft' check (listing_status in ('Draft','Available','Reserved','Under Negotiation','Under Contract','Leased','Sold','Withdrawn','Expired')),
  notes text, archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, listing_ref)
);

create table public.property_owners (
  property_id uuid not null references public.properties(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete restrict,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (property_id, contact_id)
);

create table public.requirements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete restrict,
  reference text not null default ('RQ-' || lpad(nextval('public.requirement_ref_seq')::text, 5, '0')),
  transaction_type text not null check (transaction_type in ('Buy','Lease')),
  category text,
  budget_min numeric(14,2) check (budget_min >= 0), budget_max numeric(14,2) check (budget_max >= 0),
  lot_min numeric(12,2), lot_max numeric(12,2), floor_min numeric(12,2), floor_max numeric(12,2),
  bedrooms int, bathrooms int, parking_required int, furnishing text,
  required_features text[] not null default '{}', preferred_features text[] not null default '{}',
  notes text,
  timeline text check (timeline in ('Immediate','Within 30 days','Within 3 months','Within 6 months','Flexible','Custom')),
  timeline_notes text,
  status text not null default 'Active' check (status in ('Active','Paused','Fulfilled','Cancelled','Archived')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, reference),
  check (budget_max is null or budget_min is null or budget_max >= budget_min)
);

create table public.requirement_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  requirement_id uuid not null references public.requirements(id) on delete cascade,
  location text not null
);

create table public.property_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  requirement_id uuid not null references public.requirements(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  score numeric(5,2) check (score between 0 and 100),
  quality_label text,
  matched_criteria jsonb not null default '[]'::jsonb,
  unmet_mandatory jsonb not null default '[]'::jsonb,
  unknown_criteria jsonb not null default '[]'::jsonb,
  source text not null default 'auto' check (source in ('auto','manual')),
  status text not null default 'suggested' check (status in ('suggested','accepted','dismissed','sent')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (requirement_id, property_id)
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete restrict,
  pipeline text not null check (pipeline in ('sales','lease')),
  stage text not null,
  expected_value numeric(14,2), commission_rate numeric(5,2), commission_amount numeric(14,2),
  notes text, archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.deal_properties (
  deal_id uuid not null references public.deals(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete restrict,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (deal_id, property_id)
);

create table public.deal_stage_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deal_id uuid not null references public.deals(id) on delete cascade,
  from_stage text, to_stage text not null, note text,
  changed_at timestamptz not null default now()
);

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  property_id uuid references public.properties(id) on delete set null,
  requirement_id uuid references public.requirements(id) on delete set null,
  deal_id uuid references public.deals(id) on delete set null,
  title text not null,
  due_at timestamptz not null,
  method text, notes text,
  priority text not null default 'Normal' check (priority in ('Low','Normal','High','Urgent')),
  status text not null default 'pending' check (status in ('pending','completed','rescheduled','cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  channel text not null check (channel in ('WhatsApp','Facebook Messenger','Viber','Telegram','Email','Phone call','SMS','In-person meeting','Other')),
  direction text not null check (direction in ('incoming','outgoing')),
  occurred_at timestamptz not null default now(),
  summary text not null, feedback text, next_action text,
  property_id uuid references public.properties(id) on delete set null,
  requirement_id uuid references public.requirements(id) on delete set null,
  deal_id uuid references public.deals(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null, file_name text not null, mime_type text, size_bytes bigint,
  contact_id uuid references public.contacts(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  requirement_id uuid references public.requirements(id) on delete cascade,
  deal_id uuid references public.deals(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(contact_id, property_id, requirement_id, deal_id) >= 1)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  follow_up_id uuid references public.follow_ups(id) on delete cascade,
  channel text not null check (channel in ('in_app','email')),
  kind text not null, title text not null, body text,
  status text not null default 'pending' check (status in ('pending','sent','failed','read')),
  error text, sent_at timestamptz, dedupe_key text,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, unique (user_id, name)
);
create table public.contact_tags (
  contact_id uuid not null references public.contacts(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (contact_id, tag_id)
);
create table public.property_tags (
  property_id uuid not null references public.properties(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (property_id, tag_id)
);

create index on public.contacts (user_id, phone_normalized);
create index on public.contacts (user_id, email_normalized);
create index on public.contacts (user_id, status);
create index on public.contact_roles (user_id);
create index on public.properties (user_id, listing_status);
create index on public.properties (user_id, city);
create index on public.property_owners (contact_id);
create index on public.requirements (contact_id);
create index on public.requirements (user_id, status);
create index on public.requirement_locations (requirement_id);
create index on public.property_matches (property_id);
create index on public.property_matches (user_id, status);
create index on public.deals (contact_id);
create index on public.deals (user_id, pipeline, stage);
create index on public.deal_properties (property_id);
create index on public.deal_stage_history (deal_id);
create index on public.follow_ups (user_id, status, due_at);
create index on public.follow_ups (contact_id);
create index on public.follow_ups (property_id);
create index on public.follow_ups (requirement_id);
create index on public.follow_ups (deal_id);
create index on public.activities (contact_id, occurred_at desc);
create index on public.activities (property_id);
create index on public.activities (requirement_id);
create index on public.activities (deal_id);
create index on public.documents (contact_id);
create index on public.documents (property_id);
create index on public.documents (requirement_id);
create index on public.documents (deal_id);
create index on public.notifications (user_id, status);
create index on public.notifications (follow_up_id);
create index on public.contact_tags (tag_id);
create index on public.property_tags (tag_id);
create index on public.tags (user_id);

do $$ declare t text; begin
  foreach t in array array['profiles','contacts','properties','requirements','property_matches','deals','follow_ups'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$ declare t text; begin
  foreach t in array array['contacts','contact_roles','properties','property_owners','requirements','requirement_locations',
    'property_matches','deals','deal_properties','deal_stage_history','follow_ups','activities','documents','notifications',
    'tags','contact_tags','property_tags'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name) values (new.id, new.email, new.raw_user_meta_data ->> 'full_name');
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
