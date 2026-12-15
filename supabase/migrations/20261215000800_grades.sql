-- 4단계: 내신·모의고사 성적 (관리자 업로드 → Edge Function grades-import → 아래 함수)
alter table subjects add column if not exists school_year int;
alter table subjects drop constraint if exists subjects_uniq;
alter table subjects add constraint subjects_uniq unique (entry_year, grade, semester, name);

alter table grades add column if not exists school_year int;
alter table grades add column if not exists pct numeric;          -- 백분(석차 백분율)
alter table grades add column if not exists rank_no int;
alter table grades add column if not exists rank_total int;
alter table grades drop constraint if exists grades_rank_grade_check;
alter table grades add constraint grades_rank_grade_check check (rank_grade between 1 and 9);

alter table mock_exams add column if not exists school_year int;
alter table mock_exams add column if not exists grade_level int;  -- 응시 학년
alter table mock_exams add column if not exists month int;
alter table mock_exams add column if not exists raw_score numeric;
alter table mock_exams add column if not exists std_score numeric;
alter table mock_exams add column if not exists rank_no int;

create table if not exists grade_uploads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('school','mock')),
  school_year int not null, grade int not null, term int not null,   -- 내신: 학기, 모의고사: 월
  file_name text, counts jsonb, uploaded_by uuid references auth.users(id),
  created_at timestamptz default now()
);
alter table grade_uploads enable row level security;
create policy admin_read on grade_uploads for select to authenticated using (is_admin());

-- 과목명 → 교과군 (국영수사과 평균용). 한국사는 사회로 묶음
create or replace function subject_area(n text) returns text language sql immutable set search_path = public as $$
  select case
    when n ~ '(국어|문학|독서|화법|작문|언어|매체)' then '국어'
    when n ~ '(영어|영미|English)' then '영어'
    when n ~ '(수학|대수|미적분|확률|기하|통계)' and n !~ '데이터 과학' then '수학'
    when n ~ '(한국사|사회|지리|역사|정치|윤리|경제|법|사상|세계시민)' and n !~ '(영어|과학)' then '사회'
    when n ~ '(과학|물리|화학|생명|지구|천문|탐구실험)' and n !~ '데이터 과학' then '과학'
    else '기타' end
$$;

-- 내신 반영. p_rows = [{student_no, current_no, name, subjects:[{name, credits, score, grade, pct, rank_no, rank_total}]}]
create or replace function import_school_grades(p_year int, p_grade int, p_sem int, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; s jsonb; sid uuid; ey int; subj uuid; matched int := 0; nsub int := 0; un text[] := '{}';
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    sid := null;
    select e.student_id, st.entry_year into sid, ey from enrollments e join students st on st.id = e.student_id
      where e.school_year = p_year and e.student_no = r->>'student_no' and replace(st.name,' ','') = replace(r->>'name',' ','');
    if sid is null and coalesce(r->>'current_no','') <> '' then
      select e.student_id, st.entry_year into sid, ey from enrollments e join students st on st.id = e.student_id
        where e.school_year = (select max(school_year) from enrollments) and e.student_no = r->>'current_no'
          and replace(st.name,' ','') = replace(r->>'name',' ','');
    end if;
    if sid is null then un := un || (coalesce(r->>'student_no','?') || ' ' || coalesce(r->>'name','')); continue; end if;
    matched := matched + 1;
    for s in select * from jsonb_array_elements(r->'subjects') loop
      insert into subjects(entry_year, school_year, grade, semester, area, name, credits, graded_5)
      values (ey, p_year, p_grade, p_sem, subject_area(s->>'name'), s->>'name', nullif(s->>'credits','')::numeric, true)
      on conflict (entry_year, grade, semester, name) do update set credits = excluded.credits, school_year = excluded.school_year
      returning id into subj;
      insert into grades(student_id, subject_id, school_year, rank_grade, raw_score, pct, rank_no, rank_total)
      values (sid, subj, p_year, nullif(s->>'grade','')::int, nullif(s->>'score','')::numeric, nullif(s->>'pct','')::numeric,
              nullif(s->>'rank_no','')::int, nullif(s->>'rank_total','')::int)
      on conflict (student_id, subject_id) do update set rank_grade = excluded.rank_grade, raw_score = excluded.raw_score,
        pct = excluded.pct, rank_no = excluded.rank_no, rank_total = excluded.rank_total, school_year = excluded.school_year;
      nsub := nsub + 1;
    end loop;
  end loop;
  return jsonb_build_object('matched', matched, 'grades', nsub, 'unmatched', to_jsonb(un));
end $$;

-- 모의고사 반영. p_rows = [{student_no, name, scores:[{subject, raw, std, pct, grade, rank_no}]}]
create or replace function import_mock_scores(p_year int, p_grade int, p_month int, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; s jsonb; sid uuid; matched int := 0; n int := 0; un text[] := '{}'; d date := make_date(p_year, p_month, 1);
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    sid := null;
    select e.student_id into sid from enrollments e join students st on st.id = e.student_id
      where e.school_year = p_year and e.student_no = r->>'student_no' and replace(st.name,' ','') = replace(r->>'name',' ','');
    if sid is null then un := un || (coalesce(r->>'student_no','?') || ' ' || coalesce(r->>'name','')); continue; end if;
    matched := matched + 1;
    for s in select * from jsonb_array_elements(r->'scores') loop
      insert into mock_exams(student_id, exam_date, subject, school_year, grade_level, month, raw_score, std_score, percentile, grade, rank_no)
      values (sid, d, s->>'subject', p_year, p_grade, p_month, nullif(s->>'raw','')::numeric, nullif(s->>'std','')::numeric,
              nullif(s->>'pct','')::numeric, nullif(s->>'grade','')::int, nullif(s->>'rank_no','')::int)
      on conflict (student_id, exam_date, subject) do update set raw_score = excluded.raw_score, std_score = excluded.std_score,
        percentile = excluded.percentile, grade = excluded.grade, rank_no = excluded.rank_no, grade_level = excluded.grade_level;
      n := n + 1;
    end loop;
  end loop;
  return jsonb_build_object('matched', matched, 'scores', n, 'unmatched', to_jsonb(un));
end $$;
revoke execute on function import_school_grades(int,int,int,jsonb), import_mock_scores(int,int,int,jsonb) from public, anon, authenticated;

-- 학기별 평균 (학점 가중, 등급 있는 과목만). 조회자 권한 그대로 → 본인·교사만 보임
create or replace view grade_term_avg with (security_invoker = on) as
select g.student_id, s.school_year, s.grade, s.semester,
  round(sum(g.rank_grade * s.credits) / nullif(sum(s.credits) filter (where g.rank_grade is not null), 0), 2) as avg_all,
  round(sum(g.rank_grade * s.credits) filter (where s.area in ('국어','영어','수학','사회','과학'))
        / nullif(sum(s.credits) filter (where g.rank_grade is not null and s.area in ('국어','영어','수학','사회','과학')), 0), 2) as avg_core,
  sum(s.credits) filter (where g.rank_grade is not null) as credits
from grades g join subjects s on s.id = g.subject_id
group by g.student_id, s.school_year, s.grade, s.semester;

create or replace view grade_total_avg with (security_invoker = on) as
select g.student_id,
  round(sum(g.rank_grade * s.credits) / nullif(sum(s.credits) filter (where g.rank_grade is not null), 0), 2) as avg_all,
  round(sum(g.rank_grade * s.credits) filter (where s.area in ('국어','영어','수학','사회','과학'))
        / nullif(sum(s.credits) filter (where g.rank_grade is not null and s.area in ('국어','영어','수학','사회','과학')), 0), 2) as avg_core,
  count(distinct (s.grade, s.semester)) as terms
from grades g join subjects s on s.id = g.subject_id
group by g.student_id;
revoke all on grade_term_avg, grade_total_avg from anon;
grant select on grade_term_avg, grade_total_avg to authenticated;
