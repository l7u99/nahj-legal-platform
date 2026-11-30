-- Adds explicit pre/post measurement pairing and configurable KPI targets.
alter table public.impact_surveys
  add column if not exists evaluation_phase text not null default 'single'
    check (evaluation_phase in ('single','pre','post')),
  add column if not exists evaluation_pair_key text;

create index if not exists impact_surveys_evaluation_pair_idx
  on public.impact_surveys (category, evaluation_pair_key, evaluation_phase)
  where evaluation_pair_key is not null;

create table if not exists public.impact_kpi_targets (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('meetings','partners','teams','general')),
  metric_key text not null,
  target_value numeric not null check (target_value >= 0),
  unit text not null default '%',
  period_label text not null default 'شهري',
  notes text not null default '',
  active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category, metric_key)
);

alter table public.impact_kpi_targets enable row level security;
drop policy if exists "Active impact members manage KPI targets" on public.impact_kpi_targets;
create policy "Active impact members manage KPI targets"
  on public.impact_kpi_targets for all to authenticated
  using (public.is_active_impact_member())
  with check (public.is_active_impact_member() and created_by = auth.uid());

comment on table public.impact_kpi_targets is
  'Admin-managed KPI target values for Athar dashboards. Actuals are computed from recorded survey data.';
