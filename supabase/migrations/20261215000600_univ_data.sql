-- 대입 자료 적재용 구조 (자료 자체는 저장소에 넣지 않음, 관리자 업로드 또는 서버에서 직접 적재)
alter table programs add column if not exists field text;   -- 계열 코드(인/자/예/전 등)
alter table results  add column if not exists track_type text;
alter table programs drop constraint if exists programs_university_id_dept_track_name_key;
alter table programs drop constraint if exists programs_uniq;
alter table programs add constraint programs_uniq unique (university_id, dept, track_type, track_name);
create index if not exists results_program_idx on results(program_id);
create index if not exists results_dataset_idx on results(dataset_id);
create index if not exists programs_major_idx on programs(major_l, major_m);
create index if not exists programs_univ_idx on programs(university_id);

-- 화면용 뷰: 활성 데이터셋만, 조회자 권한(RLS) 그대로 적용
create or replace view univ_rows with (security_invoker = on) as
select r.program_id as id, u.name as univ, u.region, p.track_type as type, p.track_name as track, p.dept,
       p.major_l, p.major_m, p.field, r.quota, r.comp_rate, r.cut50_5, r.cut70_5, r.cut70 as cut70_raw,
       r.grade_system, r.csat_min, r.extra, d.school_year, d.source
from results r
join datasets d on d.id = r.dataset_id and d.is_active
join programs p on p.id = r.program_id
join universities u on u.id = p.university_id;

create or replace view univ_tree with (security_invoker = on) as
select major_l, major_m, count(*)::int as n from univ_rows group by major_l, major_m;

revoke all on univ_rows, univ_tree from anon;
grant select on univ_rows, univ_tree to authenticated;
