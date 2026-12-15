-- 보안 점검(advisor) 반영
-- 1) RLS 빠진 테이블
alter table reset_attempts   enable row level security;   -- 정책 없음: service role 전용
alter table subjects         enable row level security;
alter table import_templates enable row level security;
create policy members_read on subjects for select to authenticated using (true);
create policy admin_write  on subjects for all to authenticated using (is_admin()) with check (is_admin());
create policy admin_all    on import_templates for all to authenticated using (is_admin()) with check (is_admin());
-- 활성 데이터셋은 회원이 볼 수 있어야 입결(results) 정책이 동작함
create policy members_read on datasets for select to authenticated using (is_active or is_admin());

-- 2) 광문고 합격 집계 뷰: 조회자 권한으로 동작, 학생 공개는 3단계에서 집계 함수로 제공
alter view school_outcome_summary set (security_invoker = on);
revoke all on school_outcome_summary from anon;

-- 3) 함수 search_path 고정
alter function to_5grade(numeric)        set search_path = public;
alter function results_fill_5()          set search_path = public;
alter function is_teacher()              set search_path = public;
alter function is_admin()                set search_path = public;
alter function my_student()              set search_path = public;
alter function normalize_answer(text)    set search_path = public;
alter function reset_locked(text)        set search_path = public;

-- 4) 로그인 전(anon)에는 권한 함수·내 정보 함수 호출 불가, 민감 테이블은 클라이언트 권한 자체를 회수
revoke execute on function is_teacher(), is_admin(), my_student(), me() from public, anon;
grant  execute on function is_teacher(), is_admin(), my_student(), me() to authenticated;
revoke execute on function reset_locked(text) from public, anon, authenticated;
revoke all on login_aliases, security_answers, reset_attempts from anon, authenticated;
