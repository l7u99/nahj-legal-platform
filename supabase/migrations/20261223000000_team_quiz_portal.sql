create table if not exists public.team_quiz_questions (
  id uuid primary key default gen_random_uuid(),
  prompt text not null check (char_length(trim(prompt)) between 5 and 500),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_option smallint not null check (correct_option between 0 and 3),
  explanation text not null default '',
  position integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.team_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  participant_name text not null check (char_length(trim(participant_name)) between 3 and 100),
  participant_key text not null unique,
  score integer not null check (score >= 0),
  total_questions integer not null check (total_questions > 0),
  submitted_at timestamptz not null default now()
);
create index if not exists team_quiz_questions_active_position_idx on public.team_quiz_questions (is_active, position);
create index if not exists team_quiz_attempts_leaderboard_idx on public.team_quiz_attempts (score desc, submitted_at asc);
alter table public.team_quiz_questions enable row level security;
alter table public.team_quiz_attempts enable row level security;
drop policy if exists "Public can read active team quiz questions" on public.team_quiz_questions;
create policy "Public can read active team quiz questions" on public.team_quiz_questions for select to anon, authenticated using (is_active = true);
drop policy if exists "Admins manage team quiz questions" on public.team_quiz_questions;
create policy "Admins manage team quiz questions" on public.team_quiz_questions for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Public can read team quiz leaderboard" on public.team_quiz_attempts;
create policy "Public can read team quiz leaderboard" on public.team_quiz_attempts for select to anon, authenticated using (true);
revoke all on public.team_quiz_questions from anon, authenticated;
grant select (id, prompt, options, position, is_active) on public.team_quiz_questions to anon, authenticated;
grant select (participant_name, score, total_questions, submitted_at) on public.team_quiz_attempts to anon, authenticated;
