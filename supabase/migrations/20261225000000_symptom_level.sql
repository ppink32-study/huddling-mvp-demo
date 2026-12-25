-- 증상 기록의 속 상태 4단계: 1 편안, 2 보통, 3 불편, 4 심각 (고르지 않으면 비어 있음)
alter table public.symptoms add column level smallint check (level between 1 and 4);

grant insert (level), update (level) on public.symptoms to authenticated;
