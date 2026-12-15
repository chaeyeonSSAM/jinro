-- 정시 입결: 군, 백분위 컷, 반영 비율, 정성평가·내신 반영 여부
alter table results add column if not exists jungsi_group text check (jungsi_group in ('가','나','다'));
alter table results add column if not exists cut_pct50 numeric;   -- 국수탐 백분위 평균 50% 컷
alter table results add column if not exists cut_pct70 numeric;   -- 국수탐 백분위 평균 70% 컷
alter table results add column if not exists ratio text;          -- 반영 비율 예) 국30 수35 영20 탐15
alter table results add column if not exists eng_method text;     -- 영어 반영 방식 (가산/감점/비율)
alter table results add column if not exists qualitative boolean default false;   -- 면접·서류 등 정성평가 반영
alter table results add column if not exists school_record boolean default false; -- 학생부 교과(내신) 반영
create index if not exists results_pct70 on results(cut_pct70);

create or replace view univ_rows with (security_invoker = on) as
select r.program_id as id, u.name as univ, u.region, p.track_type as type, p.track_name as track, p.dept,
       p.major_l, p.major_m, p.field, r.quota, r.comp_rate, r.cut50_5, r.cut70_5, r.cut70 as cut70_raw,
       r.grade_system, coalesce(tr.csat_min, r.csat_min) as csat_min, r.extra, d.school_year, d.source,
       tr.method, tr.interview, tr.note as rule_note, tr.source as rule_source, tr.school_year as rule_year,
       r.jungsi_group, r.cut_pct50, r.cut_pct70, r.ratio, r.eng_method, r.qualitative, r.school_record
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
