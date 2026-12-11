-- S14. 리포트를 연 것도 이용 지표로 남길 수 있게 합니다.
-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행합니다.
alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check
  check (kind in ('meal_open', 'meal_save', 'symptom_open', 'symptom_save', 'report_open'));
