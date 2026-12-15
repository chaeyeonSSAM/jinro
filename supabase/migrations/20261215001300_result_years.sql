-- 입결 연도별: 같은 전형에 여러 학년도 입결이 있으면 화면 기본 열은 최신, 상세 창에서 이전 연도까지 봄
create index if not exists results_program on results(program_id);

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
) tr on true
where not exists (  -- 더 최신 학년도 입결이 있으면 그쪽만
  select 1 from results r2 join datasets d2 on d2.id = r2.dataset_id and d2.is_active and d2.kind = d.kind
  where r2.program_id = r.program_id and d2.school_year > d.school_year);
revoke all on univ_rows from anon;
grant select on univ_rows to authenticated;

create or replace view univ_history with (security_invoker = on) as
select r.program_id as id, d.school_year, d.kind, d.source, r.quota, r.comp_rate, r.cut50_5, r.cut70_5, r.cut70 as cut70_raw, r.cut_pct50, r.cut_pct70
from results r join datasets d on d.id = r.dataset_id and d.is_active;
revoke all on univ_history from anon;
grant select on univ_history to authenticated;
