-- 모집요강 기준 전형 규칙: 수능 최저, 전형 방법, 면접 등. 대학+전형(+학과 조건) 단위
create table if not exists track_rules (
  id uuid primary key default gen_random_uuid(),
  school_year int not null,                 -- 입시 학년도 (2027)
  univ_name text not null,                  -- universities.name 과 같은 표기 (예: 고려대학교(서울))
  track_name text not null,                 -- programs.track_name 과 같은 표기 (앞부분 일치)
  dept_regex text,                          -- 특정 학과만 (정규식), 없으면 전형 전체
  csat_min text not null default 'X',       -- 'X' 또는 '3합 7 (탐1), 한국사 4'
  method text,                              -- 전형 방법 요약
  interview text,                           -- 면접 여부·비중
  note text,
  source text,                              -- 모집요강 파일명·쪽
  updated_by uuid references auth.users(id),
  updated_at timestamptz default now()
);
create index if not exists track_rules_key on track_rules(univ_name, track_name);
alter table track_rules enable row level security;
create policy members_read on track_rules for select to authenticated using (true);
create policy admin_write on track_rules for all to authenticated using (is_admin()) with check (is_admin());

-- 화면용 뷰에 규칙 연결: 학과 조건이 있는 규칙을 먼저, 최신 학년도를 먼저
create or replace view univ_rows with (security_invoker = on) as
select r.program_id as id, u.name as univ, u.region, p.track_type as type, p.track_name as track, p.dept,
       p.major_l, p.major_m, p.field, r.quota, r.comp_rate, r.cut50_5, r.cut70_5, r.cut70 as cut70_raw,
       r.grade_system, coalesce(tr.csat_min, r.csat_min) as csat_min, r.extra, d.school_year, d.source,
       tr.method, tr.interview, tr.note as rule_note, tr.source as rule_source, tr.school_year as rule_year
from results r
join datasets d on d.id = r.dataset_id and d.is_active
join programs p on p.id = r.program_id
join universities u on u.id = p.university_id
left join lateral (
  select t.* from track_rules t
  where t.univ_name = u.name and p.track_name like t.track_name || '%'
    and (t.dept_regex is null or p.dept ~ t.dept_regex)
  order by (t.dept_regex is not null) desc, t.school_year desc, t.updated_at desc limit 1
) tr on true;
revoke all on univ_rows from anon;
grant select on univ_rows to authenticated;
