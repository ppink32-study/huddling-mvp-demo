-- S4·S5. 식후 타이머
-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행합니다.

-- 1) 마지막으로 설정한 시간(분). 30분~5시간, 10분 단위
alter table public.profiles
  add column timer_minutes integer not null default 180
  check (timer_minutes between 30 and 300 and timer_minutes % 10 = 0);

grant update (timer_minutes) on public.profiles to authenticated;

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2) 타이머 표. closed_at 이 비어 있으면 아직 닫지 않은 타이머입니다.
create table public.timers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  closed_at timestamptz
);

-- 닫지 않은 타이머는 한 사람당 1개
create unique index timers_one_open_per_user on public.timers (user_id) where closed_at is null;

-- 3) 권한: 본인의 타이머만 만들고 읽고 바꿉니다. 만들기는 동의한 뒤에만 됩니다.
alter table public.timers enable row level security;

revoke all on public.timers from anon, authenticated;
grant select on public.timers to authenticated;
grant insert (ends_at) on public.timers to authenticated;
grant update (ends_at, closed_at) on public.timers to authenticated;

create policy "timers_select_own" on public.timers
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "timers_insert_own" on public.timers
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.has_consented());

create policy "timers_update_own" on public.timers
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4) 새로 시작: 기존 타이머를 닫고, 새 타이머를 만들고, 설정한 시간을 기억합니다.
create function public.start_timer(p_minutes integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.profiles set timer_minutes = p_minutes where user_id = (select auth.uid());
  update public.timers set closed_at = now() where user_id = (select auth.uid()) and closed_at is null;
  insert into public.timers (ends_at) values (now() + make_interval(mins => p_minutes));
end;
$$;

-- 5) 시간 변경: 끝나는 시각 = 시작한 시각 + 새로 고른 시간
create function public.change_timer(p_id uuid, p_minutes integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.profiles set timer_minutes = p_minutes where user_id = (select auth.uid());
  update public.timers set ends_at = started_at + make_interval(mins => p_minutes)
    where id = p_id and closed_at is null;
end;
$$;

revoke execute on function public.start_timer(integer) from public, anon;
revoke execute on function public.change_timer(uuid, integer) from public, anon;
grant execute on function public.start_timer(integer) to authenticated;
grant execute on function public.change_timer(uuid, integer) to authenticated;
