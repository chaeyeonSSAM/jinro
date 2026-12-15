-- 면접 유형(제시문 기반, 제출서류 기반, MMI 등)과 대학별 대표 입결(추천 정렬용)
alter table track_rules add column if not exists interview_type text;

create or replace view univ_rows with (security_invoker = on) as
select r.program_id as id, u.name as univ, u.region, p.track_type as type, p.track_name as track, p.dept,
       p.major_l, p.major_m, p.field, r.quota, r.comp_rate, r.cut50_5, r.cut70_5, r.cut70 as cut70_raw,
       r.grade_system, coalesce(tr.csat_min, r.csat_min) as csat_min, r.extra, d.school_year, d.source,
       tr.method, tr.interview, tr.note as rule_note, tr.source as rule_source, tr.school_year as rule_year,
       r.jungsi_group, r.cut_pct50, r.cut_pct70, r.ratio, r.eng_method, r.qualitative, r.school_record,
       tr.interview_type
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

-- 대학별 대표 입결: 교과·종합 5등급 70%컷 중앙값. 학과 하나만 유난히 높은 컷(대학 자체 환산이 후한 경우)을 걸러 내는 데 씀
create or replace view univ_level with (security_invoker = on) as
select univ, round((percentile_cont(0.5) within group (order by cut70_5))::numeric, 2) as med5, count(*) as n
from univ_rows where type in ('교과', '종합') and cut70_5 is not null group by univ;
revoke all on univ_level from anon;
grant select on univ_level to authenticated;

-- 광문고 선배 합불: 학과(전형)별 등급 구간 집계. 3건 이상일 때만, 개인 정보 없이
create or replace function program_outcomes(p_program uuid)
returns table(year int, band numeric, passed int, failed int)
language sql stable security definer set search_path = public as $$
  with o as (select * from school_outcomes where program_id = p_program and gpa_5 is not null)
  select o.year, floor(o.gpa_5 * 4) / 4 as band,
         count(*) filter (where o.result <> '불합격')::int, count(*) filter (where o.result = '불합격')::int
  from o where (select count(*) from o) >= 3
  group by 1, 2 order by 1 desc, 2;
$$;
revoke execute on function program_outcomes(uuid) from public, anon;
grant execute on function program_outcomes(uuid) to authenticated;
