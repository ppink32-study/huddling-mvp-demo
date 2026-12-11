-- 홈 개편: 메모 기록, 타이머의 기준 식사 시각 고르기
-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행합니다.

-- 1) 메모 표
create table public.memos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  noted_at timestamptz not null,
  content text not null check (char_length(btrim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index memos_user_time on public.memos (user_id, noted_at);

-- 2) 권한: 본인 메모만 만들고 읽고 고치고 지웁니다. 만들기는 동의한 뒤에만 됩니다.
alter table public.memos enable row level security;

revoke all on public.memos from anon, authenticated;
grant select, delete on public.memos to authenticated;
grant insert (noted_at, content) on public.memos to authenticated;
grant update (noted_at, content) on public.memos to authenticated;

create policy "memos_select_own" on public.memos
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "memos_insert_own" on public.memos
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.has_consented()
    and noted_at <= now() + interval '5 minutes'
  );

create policy "memos_update_own" on public.memos
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and noted_at <= now() + interval '5 minutes');

create policy "memos_delete_own" on public.memos
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3) 기준 식사 시각을 골라서 타이머 시작
create function public.start_timer_at(p_minutes integer, p_started_at timestamptz)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_started_at > now() + interval '5 minutes' then
    raise exception '식사 시각은 지금보다 뒤일 수 없어요';
  end if;

  update public.profiles set timer_minutes = p_minutes where user_id = (select auth.uid());
  update public.timers set closed_at = now() where user_id = (select auth.uid()) and closed_at is null;
  insert into public.timers (started_at, ends_at)
    values (p_started_at, p_started_at + make_interval(mins => p_minutes));
end;
$$;

-- 4) 진행 중인 타이머의 기준 시각과 시간 바꾸기
grant update (started_at) on public.timers to authenticated;

create function public.change_timer_at(p_id uuid, p_minutes integer, p_started_at timestamptz)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_started_at > now() + interval '5 minutes' then
    raise exception '식사 시각은 지금보다 뒤일 수 없어요';
  end if;

  update public.profiles set timer_minutes = p_minutes where user_id = (select auth.uid());
  update public.timers
    set started_at = p_started_at, ends_at = p_started_at + make_interval(mins => p_minutes)
    where id = p_id and closed_at is null;
end;
$$;

revoke execute on function public.start_timer_at(integer, timestamptz) from public, anon;
revoke execute on function public.change_timer_at(uuid, integer, timestamptz) from public, anon;
grant execute on function public.start_timer_at(integer, timestamptz) to authenticated;
grant execute on function public.change_timer_at(uuid, integer, timestamptz) to authenticated;
