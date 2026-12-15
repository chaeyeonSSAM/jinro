-- 광문진로나침반: 계정·명렬 관련 서버 함수
-- 이 함수들은 service role(Edge Function)만 호출할 수 있음

-- 담임반은 학년도별로 보관
create table if not exists teacher_homerooms (
  user_id     uuid references profiles(id) on delete cascade,
  school_year int not null,
  homeroom    text not null,              -- '2-11'
  primary key (user_id, school_year)
);
alter table teacher_homerooms enable row level security;
create policy read_all_teachers on teacher_homerooms for select using (is_teacher() or user_id = auth.uid());

-- 학년도 전환 시 동명이인 확인 목록
create table if not exists roster_review (
  id          uuid primary key default gen_random_uuid(),
  school_year int not null,
  grade int not null, class_no int not null, number int not null,
  name        text not null,
  candidates  uuid[] not null default '{}',   -- 작년 같은 이름 학생들
  resolved    boolean not null default false,
  created_at  timestamptz default now(),
  unique (school_year, grade, class_no, number)
);
alter table roster_review enable row level security;
create policy admin_read on roster_review for select using (is_admin());
create policy admin_read on roster_uploads for select using (is_admin());
alter table roster_uploads enable row level security;

-- 확인 질문 답 정규화: 유니코드 정규화, 공백 제거, 소문자
create or replace function normalize_answer(t text) returns text language sql immutable as $$
  select lower(regexp_replace(normalize(coalesce(t,''), NFKC), '\s', '', 'g'))
$$;

create or replace function set_security_answers(p_user uuid, p_answers text[]) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare i int;
begin
  if array_length(p_answers,1) <> 10 then raise exception 'answers must be 10'; end if;
  delete from security_answers where user_id = p_user;
  for i in 1..10 loop
    if normalize_answer(p_answers[i]) = '' then raise exception 'empty answer %', i; end if;
    insert into security_answers(user_id, question_no, answer_hash)
    values (p_user, i, crypt(normalize_answer(p_answers[i]), gen_salt('bf')));
  end loop;
end $$;

create or replace function verify_security_answers(p_user uuid, p_nos int[], p_answers text[]) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare i int; ok int := 0; h text;
begin
  if array_length(p_nos,1) is distinct from array_length(p_answers,1) then return false; end if;
  for i in 1..array_length(p_nos,1) loop
    select answer_hash into h from security_answers where user_id = p_user and question_no = p_nos[i];
    if h is not null and crypt(normalize_answer(p_answers[i]), h) = h then ok := ok + 1; end if;
  end loop;
  return ok = array_length(p_nos,1);
end $$;

-- 최근 30분 실패 5회 이상이면 잠금
create or replace function reset_locked(p_alias text) returns boolean language sql stable as $$
  select count(*) >= 5 from reset_attempts
  where alias = p_alias and not ok and tried_at > now() - interval '30 minutes'
$$;

-- 학생 계정·학부모 계정에 새 학번 아이디 추가
create or replace function add_aliases_for_student(p_student uuid, p_year int, p_student_no text) returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; a text;
begin
  for r in select id, role, parent_slot from profiles where student_id = p_student loop
    a := right(p_year::text, 2) || p_student_no || case when r.role = 'parent' then '-P' || r.parent_slot else '' end;
    insert into login_aliases(alias, user_id, school_year) values (a, r.id, p_year) on conflict (alias) do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 명렬 반영. p_rows = [{"grade":2,"class_no":11,"number":5,"name":"홍길동"}, ...]
-- 작년 한 학년 아래에 같은 이름이 하나뿐이면 같은 학생으로 연결, 여럿이면 확인 목록, 없으면 새 학생
create or replace function import_roster(p_year int, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; g int; c int; n int; nm text; sid uuid; cands uuid[]; cur record;
        linked int := 0; created int := 0; review int := 0; unchanged int := 0;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    g := (r->>'grade')::int; c := (r->>'class_no')::int; n := (r->>'number')::int; nm := trim(r->>'name');
    select e.student_id, s.name into cur from enrollments e join students s on s.id = e.student_id
      where e.school_year = p_year and e.grade = g and e.class_no = c and e.number = n;
    if found and cur.name = nm then unchanged := unchanged + 1; continue; end if;
    if found then delete from enrollments where school_year = p_year and grade = g and class_no = c and number = n; end if;

    select coalesce(array_agg(e.student_id), '{}') into cands
      from enrollments e join students s on s.id = e.student_id
      where e.school_year = p_year - 1 and e.grade = g - 1 and s.name = nm and e.status = 'active'
        and not exists (select 1 from enrollments x where x.student_id = e.student_id and x.school_year = p_year);

    if g > 1 and array_length(cands, 1) > 1 then
      insert into roster_review(school_year, grade, class_no, number, name, candidates)
      values (p_year, g, c, n, nm, cands)
      on conflict (school_year, grade, class_no, number) do update set name = excluded.name, candidates = excluded.candidates, resolved = false;
      review := review + 1; continue;
    end if;

    if g > 1 and array_length(cands, 1) = 1 then
      sid := cands[1]; linked := linked + 1;
    else
      insert into students(entry_year, name) values (p_year - g + 1, nm) returning id into sid;
      created := created + 1;
    end if;
    insert into enrollments(student_id, school_year, grade, class_no, number) values (sid, p_year, g, c, n);
    perform add_aliases_for_student(sid, p_year, g::text || lpad(c::text,2,'0') || lpad(n::text,2,'0'));
  end loop;
  return jsonb_build_object('linked', linked, 'created', created, 'review', review, 'unchanged', unchanged);
end $$;

-- 확인 목록 해결: p_student 가 null 이면 새 학생으로 등록
create or replace function resolve_roster_review(p_id uuid, p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
declare rv roster_review; sid uuid;
begin
  select * into rv from roster_review where id = p_id and not resolved;
  if not found then raise exception 'review not found'; end if;
  if p_student is null then
    insert into students(entry_year, name) values (rv.school_year - rv.grade + 1, rv.name) returning id into sid;
  else
    if not (p_student = any(rv.candidates)) then raise exception 'not a candidate'; end if;
    sid := p_student;
  end if;
  insert into enrollments(student_id, school_year, grade, class_no, number) values (sid, rv.school_year, rv.grade, rv.class_no, rv.number);
  perform add_aliases_for_student(sid, rv.school_year, rv.grade::text || lpad(rv.class_no::text,2,'0') || lpad(rv.number::text,2,'0'));
  update roster_review set resolved = true where id = p_id;
end $$;

revoke execute on function set_security_answers(uuid, text[]), verify_security_answers(uuid, int[], text[]),
  add_aliases_for_student(uuid, int, text), import_roster(int, jsonb), resolve_roster_review(uuid, uuid)
  from public, anon, authenticated;

-- 로그인한 사용자가 자기 정보를 읽는 함수 (헤더의 "이름/역할" 표시용)
create or replace function me() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'role', p.role, 'display_name', p.display_name, 'parent_slot', p.parent_slot,
    'teacher_status', p.teacher_status, 'is_admin', p.is_admin and p.teacher_status = 'active',
    'is_root_admin', p.is_root_admin, 'dept', p.dept, 'student_id', p.student_id,
    'student_no', (select e.student_no from enrollments e where e.student_id = p.student_id order by e.school_year desc limit 1),
    'homeroom', (select h.homeroom from teacher_homerooms h where h.user_id = p.id order by h.school_year desc limit 1))
  from profiles p where p.id = auth.uid()
$$;
grant execute on function me() to authenticated;
