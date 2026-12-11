-- S2. 건강 정보 동의 및 접근 권한
-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행합니다.

-- 1) 동의 기록 표: 한 사람당 한 줄
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  consented_at timestamptz not null default now()
);

-- 2) 권한: 로그인한 사람이 '자기 줄'만 만들고 읽습니다. 고치기·지우기는 못 합니다.
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- 동의 시각은 앱이 정하지 못하고 DB의 시계로 기록됩니다.
grant insert (user_id) on public.profiles to authenticated;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- 3) "동의 전에는 어떤 기록도 저장할 수 없다"
--    앞으로 만드는 기록 표(타이머, 식사, 증상 등)의 저장 규칙에서 이 함수를 씁니다.
--    예: with check ((select auth.uid()) = user_id and public.has_consented())
create function public.has_consented()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.profiles where user_id = (select auth.uid()));
$$;

revoke execute on function public.has_consented() from public, anon;
grant execute on function public.has_consented() to authenticated;
