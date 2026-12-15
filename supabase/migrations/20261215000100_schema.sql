-- 광문진로나침반 1단계 스키마 (초안)
-- Supabase SQL Editor에서 순서대로 실행. 실제 학생 데이터는 이 파일에 넣지 않음.
create extension if not exists pgcrypto;

-- ===== 1. 학생 원장 (학년도가 바뀌어도 같은 사람) =====
create table students (
  id          uuid primary key default gen_random_uuid(),
  entry_year  int  not null,               -- 입학 학년도 (2025 입학 = 5등급제 첫 세대)
  name        text not null,
  created_at  timestamptz default now()
);

-- 학년도별 재적 (명렬 업로드 결과)
create table enrollments (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references students(id) on delete cascade,
  school_year int  not null,               -- 2026
  grade       int  not null check (grade between 1 and 3),
  class_no    int  not null,
  number      int  not null,
  student_no  text generated always as (grade::text || lpad(class_no::text,2,'0') || lpad(number::text,2,'0')) stored,
  status      text not null default 'active' check (status in ('active','left','review')),
  unique (school_year, grade, class_no, number)
);
create index on enrollments (school_year, student_no);

-- 명렬 업로드 이력
create table roster_uploads (
  id          uuid primary key default gen_random_uuid(),
  school_year int not null,
  file_path   text not null,               -- storage 'private/rosters/...'
  counts      jsonb,                        -- {"1":425,"2":391,"3":401,"skipped":28,"review":34}
  uploaded_by uuid references auth.users(id),
  created_at  timestamptz default now()
);

-- ===== 2. 계정·권한 =====
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  role          text not null check (role in ('student','parent','teacher')),
  student_id    uuid references students(id),          -- 학생·학부모만
  parent_slot   int  check (parent_slot in (1,2)),      -- 학부모만
  display_name  text not null,                          -- 학생 이름(학부모도 학생 이름) / 교사 이름
  dept          text,
  homeroom      text,                                   -- '2-11'
  teacher_status text check (teacher_status in ('pending','active','revoked')),
  is_admin      boolean not null default false,
  is_root_admin boolean not null default false,         -- 최초 관리자, 해제 불가
  created_at    timestamptz default now(),
  check ((role='parent') = (parent_slot is not null)),
  check ((role in ('student','parent')) = (student_id is not null))
);
-- 학생 1계정, 학부모 2계정 제한
create unique index one_student_account on profiles (student_id) where role='student';
create unique index two_parent_slots   on profiles (student_id, parent_slot) where role='parent';
create unique index unique_teacher_name on profiles (display_name) where role='teacher';

-- 로그인 아이디(별칭): 2621101, 2730101, 2621101-P1, 김채연
create table login_aliases (
  alias      text primary key,
  user_id    uuid not null references profiles(id) on delete cascade,
  school_year int,
  created_at timestamptz default now()
);

-- 비밀번호 확인 질문 (답은 정규화 후 bcrypt 해시)
create table security_answers (
  user_id     uuid references profiles(id) on delete cascade,
  question_no int  check (question_no between 1 and 20),
  answer_hash text not null,
  primary key (user_id, question_no)
);
create table reset_attempts (
  alias text, tried_at timestamptz default now(), ok boolean
);

-- ===== 3. 성적 =====
create table subjects (
  id          uuid primary key default gen_random_uuid(),
  entry_year  int  not null,     -- 입학 학년도별 편성표
  grade       int, semester int,
  area        text,              -- 국어, 수학 ...
  name        text not null,
  kind        text,              -- 공통/일반선택/진로선택/융합선택
  credits     numeric,
  graded_5    boolean default true   -- 5등급 산출 여부 (사회·과학 융합선택 등은 false)
);
create table grades (
  student_id  uuid references students(id) on delete cascade,
  subject_id  uuid references subjects(id),
  rank_grade  int  check (rank_grade between 1 and 9),
  achievement text check (achievement in ('A','B','C','D','E','P')),
  raw_score   numeric, avg_score numeric, std_dev numeric,
  primary key (student_id, subject_id)
);
create table mock_exams (
  student_id uuid references students(id) on delete cascade,
  exam_date  date, subject text, percentile numeric, grade int,
  primary key (student_id, exam_date, subject)
);

-- ===== 4. 대입 데이터 (형식이 달라도 업로드로 갱신) =====
create table datasets (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null,      -- susi_result, jeongsi_result, admission_rule, school_outcome, curriculum, activity_plan
  school_year  int  not null,      -- 기준 학년도
  grade_system int  check (grade_system in (5,9)),
  source       text,               -- 출처 이름
  template_id  uuid,
  file_path    text,               -- 원본 파일 보관
  row_count    int,
  is_active    boolean default false,
  uploaded_by  uuid references auth.users(id),
  created_at   timestamptz default now()
);
create table import_templates (
  id        uuid primary key default gen_random_uuid(),
  kind      text not null,
  source    text not null,
  header_row int default 1,
  mapping   jsonb not null,        -- {"대학명":"univ","모집단위":"dept","70%컷":"cut70", "비고":null}
  unique (kind, source)
);
create table universities (
  id uuid primary key default gen_random_uuid(),
  name text unique not null, region text, campus text, founding text
);
create table programs (                 -- 대학 x 학과 x 전형
  id uuid primary key default gen_random_uuid(),
  university_id uuid references universities(id),
  dept text not null,
  track_type text,                     -- 교과/종합/논술/실기/정시
  track_name text,
  major_l text, major_m text, major_s text,   -- 대분류 > 중분류 > 소분류
  unique (university_id, dept, track_name)
);
create table results (                  -- 입결 (연도별, 원자료 그대로 + 5등급 환산)
  dataset_id uuid references datasets(id) on delete cascade,
  program_id uuid references programs(id),
  year int, quota int, comp_rate numeric,
  cut50 numeric, cut70 numeric, cut_min numeric,
  grade_system int,
  cut50_5 numeric, cut70_5 numeric, cut_min_5 numeric,  -- 환산값 (트리거로 계산)
  csat_min text,                        -- 'X' 또는 '3합 7 (탐1)'
  extra jsonb                           -- 매핑 안 된 열은 그대로 보관 → 더보기에 표시
);
create table school_outcomes (          -- 광문고 실제 지원·합격 (교사·관리자만 원본 열람)
  dataset_id uuid references datasets(id) on delete cascade,
  program_id uuid references programs(id),
  year int, result text check (result in ('합격','충원합격','불합격')),
  gpa numeric, grade_system int, gpa_5 numeric
);
-- 학생·학부모에게는 3건 이상인 학과의 집계만 공개
create view school_outcome_summary as
  select program_id, year,
         count(*) filter (where result <> '불합격') as passed,
         count(*) as applied,
         max(gpa_5) filter (where result <> '불합격') as pass_cut_5
  from school_outcomes group by program_id, year having count(*) >= 3;

-- ===== 5. 9등급 → 5등급 단순 환산 (등급 중앙 누적백분위 보간) =====
create or replace function to_5grade(g9 numeric) returns numeric language plpgsql immutable as $$
declare xs numeric[] := array[1,2,3,4,5,6,7,8,9];
        m9 numeric[] := array[2,7.5,17,31.5,50,68.5,83,92.5,98];
        m5 numeric[] := array[5,22,50,78,95];
        p numeric; i int;
begin
  if g9 is null then return null; end if;
  g9 := least(greatest(g9,1),9);
  for i in 2..9 loop
    if g9 <= xs[i] then p := m9[i-1] + (m9[i]-m9[i-1])*(g9-xs[i-1]); exit; end if;
  end loop;
  if p <= m5[1] then return 1; end if;
  for i in 2..5 loop
    if p <= m5[i] then return round(i-1 + (p-m5[i-1])/(m5[i]-m5[i-1]), 2); end if;
  end loop;
  return 5;
end $$;

create or replace function results_fill_5() returns trigger language plpgsql as $$
begin
  if new.grade_system = 9 then
    new.cut50_5 := to_5grade(new.cut50); new.cut70_5 := to_5grade(new.cut70); new.cut_min_5 := to_5grade(new.cut_min);
  else
    new.cut50_5 := new.cut50; new.cut70_5 := new.cut70; new.cut_min_5 := new.cut_min;
  end if;
  return new;
end $$;
create trigger trg_results_5 before insert or update on results for each row execute function results_fill_5();

-- ===== 6. 생기부 기록 =====
create table record_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete cascade,
  grade int, area text,                -- 자율·자치/동아리/진로/세특
  activity text, note text,
  written_by uuid references auth.users(id),
  created_at timestamptz default now()
);
create table record_analyses (          -- 교사 PDF 분석 결과
  student_id uuid references students(id) on delete cascade,
  file_path text, summary jsonb, quality_score numeric,
  analyzed_by uuid references auth.users(id), created_at timestamptz default now()
);

-- ===== 7. 권한 함수 + RLS =====
create or replace function is_teacher() returns boolean language sql stable security definer as $$
  select exists(select 1 from profiles where id=auth.uid() and role='teacher' and teacher_status='active')
$$;
create or replace function is_admin() returns boolean language sql stable security definer as $$
  select exists(select 1 from profiles where id=auth.uid() and is_admin and teacher_status='active')
$$;
create or replace function my_student() returns uuid language sql stable security definer as $$
  select student_id from profiles where id=auth.uid()
$$;

alter table students         enable row level security;
alter table enrollments      enable row level security;
alter table profiles         enable row level security;
alter table login_aliases    enable row level security;
alter table security_answers enable row level security;
alter table grades           enable row level security;
alter table mock_exams       enable row level security;
alter table record_entries   enable row level security;
alter table record_analyses  enable row level security;
alter table school_outcomes  enable row level security;
alter table datasets         enable row level security;
alter table results          enable row level security;
alter table programs         enable row level security;
alter table universities     enable row level security;

-- 본인(학생·학부모) 또는 승인 교사
create policy own_or_teacher on students    for select using (id = my_student() or is_teacher());
create policy own_or_teacher on enrollments for select using (student_id = my_student() or is_teacher());
create policy own_or_teacher on grades      for select using (student_id = my_student() or is_teacher());
create policy own_or_teacher on mock_exams  for select using (student_id = my_student() or is_teacher());
create policy own_or_teacher on record_entries for select using (student_id = my_student() or is_teacher());
create policy own_write on record_entries for insert with check (student_id = my_student() or is_teacher());
create policy teacher_only on record_analyses for all using (is_teacher()) with check (is_teacher());
create policy teacher_only on school_outcomes for select using (is_teacher());
-- 프로필: 본인 + 관리자
create policy me on profiles for select using (id = auth.uid() or is_admin());
create policy admin_update on profiles for update using (is_admin()) with check (is_admin());
-- 대입 데이터: 로그인 회원은 활성 버전 열람, 쓰기는 관리자
create policy members_read on universities for select using (auth.uid() is not null);
create policy members_read on programs     for select using (auth.uid() is not null);
create policy members_read on results      for select using (auth.uid() is not null and exists (select 1 from datasets d where d.id = dataset_id and d.is_active));
create policy admin_write on results  for all using (is_admin()) with check (is_admin());
create policy admin_write on datasets for all using (is_admin()) with check (is_admin());
-- login_aliases, security_answers: 정책 없음 = 클라이언트 접근 불가 (Edge Function이 service role로만 사용)
