create table if not exists public.impact_share_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  label text not null default 'رابط مشاركة منظومة أثَر وبقاء',
  active boolean not null default true,
  expires_at timestamptz,
  max_uses integer,
  uses_count integer not null default 0 check (uses_count >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.impact_share_members (
  user_id uuid not null references auth.users(id) on delete cascade,
  link_id uuid not null references public.impact_share_links(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, link_id)
);

alter table public.impact_share_links enable row level security;
alter table public.impact_share_members enable row level security;
revoke all on public.impact_share_links from anon, authenticated;
revoke all on public.impact_share_members from anon, authenticated;

create or replace function public.redeem_impact_share_token(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_link_id uuid;
begin
  if v_user_id is null
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) is not true
     or p_token is null
     or length(p_token) <> 64
     or p_token !~ '^[a-fA-F0-9]{64}$' then
    return false;
  end if;

  select id into v_link_id
  from public.impact_share_links
  where token_hash = encode(extensions.digest(convert_to(lower(p_token), 'UTF8'), 'sha256'), 'hex')
    and active = true
    and (expires_at is null or expires_at > now())
    and (max_uses is null or uses_count < max_uses)
  for update;

  if v_link_id is null then
    return false;
  end if;

  update public.impact_share_links
  set uses_count = uses_count + 1
  where id = v_link_id;

  insert into public.impact_share_members (user_id, link_id)
  values (v_user_id, v_link_id)
  on conflict (user_id, link_id) do nothing;

  return true;
end;
$$;

revoke all on function public.redeem_impact_share_token(text) from public, anon;
grant execute on function public.redeem_impact_share_token(text) to authenticated;

create or replace function public.is_active_impact_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select
    exists (
      select 1
      from public.admin_users au
      where au.user_id = auth.uid()
        and au.active = true
    )
    or exists (
      select 1
      from public.impact_share_members sm
      join public.impact_share_links sl on sl.id = sm.link_id
      where sm.user_id = auth.uid()
        and sl.active = true
        and (sl.expires_at is null or sl.expires_at > now())
    );
$function$;
