-- Stage 3: store the full explanation of every match.
alter table public.property_matches
  add column conflicting_criteria jsonb not null default '[]'::jsonb,
  add column score_breakdown jsonb not null default '{}'::jsonb,
  add column sent_at timestamptz;
create index on public.property_matches (requirement_id, status);
