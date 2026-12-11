-- S6·S7. 식사 기록, 증상 기록 (S8 타임라인은 이 두 표를 읽기만 합니다)
-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행합니다.

-- 1) 식사 표
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_at timestamptz not null,
  tags text[] not null check (
    cardinality(tags) >= 1
    and tags <@ array['일반식', '채소류', '단백질류', '곡류', '과일류', '죽·부드러운 음식', '기타',
                      '매운 음식', '기름진 음식', '카페인', '탄산음료', '주류', '초콜릿', '산도가 높은 음식']
  ),
  amount text not null check (amount in ('적게', '적당히', '많이')),
  name text check (char_length(name) <= 100),
  created_at timestamptz not null default now()
);

create index meals_user_time on public.meals (user_id, eaten_at);

-- 2) 증상 표. 증상 종류는 안 골라도 됩니다.
create table public.symptoms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occurred_at timestamptz not null,
  types text[] not null default '{}' check (
    types <@ array['속쓰림', '신물 올라옴', '더부룩함', '목 이물감', '트림', '기타']
  ),
  created_at timestamptz not null default now()
);

create index symptoms_user_time on public.symptoms (user_id, occurred_at);

-- 3) 권한: 본인 것만 만들고 읽습니다. 동의한 뒤에만 저장되고, 미래 시각은 거절합니다.
--    (기기 시계 차이를 위해 5분은 봐줍니다.)
alter table public.meals enable row level security;
alter table public.symptoms enable row level security;

revoke all on public.meals from anon, authenticated;
grant select on public.meals to authenticated;
grant insert (eaten_at, tags, amount, name) on public.meals to authenticated;

revoke all on public.symptoms from anon, authenticated;
grant select on public.symptoms to authenticated;
grant insert (occurred_at, types) on public.symptoms to authenticated;

create policy "meals_select_own" on public.meals
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "meals_insert_own" on public.meals
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.has_consented()
    and eaten_at <= now() + interval '5 minutes'
  );

create policy "symptoms_select_own" on public.symptoms
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "symptoms_insert_own" on public.symptoms
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.has_consented()
    and occurred_at <= now() + interval '5 minutes'
  );

-- 4) 타이머가 어느 식사에서 시작됐는지 (타이머만 켠 것은 비어 있습니다)
alter table public.timers
  add column meal_id uuid references public.meals (id) on delete set null;

grant insert (started_at, meal_id) on public.timers to authenticated;

-- 식사 완료 시각부터 세는 타이머. 본인 식사만 찾을 수 있습니다.
create function public.start_timer_from_meal(p_meal_id uuid, p_minutes integer)
returns void
language plpgsql
set search_path = ''
as $$
declare
  meal_time timestamptz;
begin
  select eaten_at into meal_time from public.meals where id = p_meal_id;
  if meal_time is null then
    raise exception '식사 기록을 찾지 못했어요';
  end if;

  update public.profiles set timer_minutes = p_minutes where user_id = (select auth.uid());
  update public.timers set closed_at = now() where user_id = (select auth.uid()) and closed_at is null;
  insert into public.timers (started_at, ends_at, meal_id)
    values (meal_time, meal_time + make_interval(mins => p_minutes), p_meal_id);
end;
$$;

revoke execute on function public.start_timer_from_meal(uuid, integer) from public, anon;
grant execute on function public.start_timer_from_meal(uuid, integer) to authenticated;
