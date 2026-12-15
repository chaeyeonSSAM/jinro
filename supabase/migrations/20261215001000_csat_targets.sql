-- 원서 전략용 수능 예상 등급: 모의고사로 자동 계산한 값을 학생·교사가 고쳐서 저장
create table if not exists csat_targets (
  student_id uuid primary key references students(id) on delete cascade,
  kor int check (kor between 1 and 9), math int check (math between 1 and 9), eng int check (eng between 1 and 9),
  inq1 int check (inq1 between 1 and 9), inq2 int check (inq2 between 1 and 9), hist int check (hist between 1 and 9),
  note text,
  updated_by uuid references auth.users(id) default auth.uid(),
  updated_at timestamptz default now()
);
alter table csat_targets enable row level security;
create policy own_or_teacher_read on csat_targets for select to authenticated using (student_id = my_student() or is_teacher());
create policy own_or_teacher_ins on csat_targets for insert to authenticated with check (student_id = my_student() or is_teacher());
create policy own_or_teacher_upd on csat_targets for update to authenticated using (student_id = my_student() or is_teacher()) with check (student_id = my_student() or is_teacher());
create policy own_or_teacher_del on csat_targets for delete to authenticated using (student_id = my_student() or is_teacher());
revoke all on csat_targets from anon;
