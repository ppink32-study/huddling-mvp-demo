-- S10·S11·S12. 기록 수정·삭제, 계정 삭제, 이용 지표
-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행합니다.

-- 1) 식사·증상: 본인 것만 고치고 지웁니다. 미래 시각으로는 고칠 수 없습니다.
grant update (eaten_at, tags, amount, name), delete on public.meals to authenticated;
grant update (occurred_at, types), delete on public.symptoms to authenticated;

create policy "meals_update_own" on public.meals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and eaten_at <= now() + interval '5 minutes');

create policy "meals_delete_own" on public.meals
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "symptoms_update_own" on public.symptoms
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and occurred_at <= now() + interval '5 minutes');

create policy "symptoms_delete_own" on public.symptoms
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 2) 계정 삭제: 로그인한 본인의 계정만 지웁니다.
--    모든 기록 표가 on delete cascade라서 기록도 함께 지워집니다.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception '로그인이 필요해요';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 3) 이용 지표. 음식·증상 내용은 넣지 않습니다.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('meal_open', 'meal_save', 'symptom_open', 'symptom_save')),
  duration_ms integer check (duration_ms >= 0),
  created_at timestamptz not null default now()
);

alter table public.events enable row level security;

-- 앱 사용자는 만들기만 합니다. 읽기·고치기·지우기는 못 합니다.
revoke all on public.events from anon, authenticated;
grant insert (kind, duration_ms) on public.events to authenticated;

create policy "events_insert_own" on public.events
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.has_consented());
