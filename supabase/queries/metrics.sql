-- 운영자용 이용 지표 집계. Supabase의 SQL Editor에서 실행합니다.
-- 개인별 내용이 아니라 횟수와 시간만 보여줍니다.
select '식사 기록 화면 열기' as 지표, count(*)::text as 값 from public.events where kind = 'meal_open'
union all
select '식사 저장', count(*)::text from public.events where kind = 'meal_save'
union all
select '식사 기록 시간 중앙값(초)',
       coalesce(round((percentile_cont(0.5) within group (order by duration_ms))::numeric / 1000, 1)::text, '-')
  from public.events where kind = 'meal_save'
union all
select '증상 기록 화면 열기', count(*)::text from public.events where kind = 'symptom_open'
union all
select '증상 저장', count(*)::text from public.events where kind = 'symptom_save'
union all
select '리포트 열기', count(*)::text from public.events where kind = 'report_open'
union all
select '타이머 사용', count(*)::text from public.timers;
