drop policy if exists "Public can read team quiz leaderboard" on public.team_quiz_attempts;
revoke all on public.team_quiz_attempts from anon, authenticated;
