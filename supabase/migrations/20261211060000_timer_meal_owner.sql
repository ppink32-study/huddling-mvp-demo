-- 보안 점검(PRD F01 "본인 기록만"): 타이머에는 본인의 식사만 연결할 수 있게 합니다.
-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행합니다.
-- RLS는 켠 채로, 타이머를 만들 때의 정책에 조건 하나를 더합니다.
alter policy "timers_insert_own" on public.timers
  with check (
    (select auth.uid()) = user_id
    and public.has_consented()
    and (
      meal_id is null
      or exists (
        select 1 from public.meals
        where meals.id = timers.meal_id
          and meals.user_id = (select auth.uid())
      )
    )
  );
