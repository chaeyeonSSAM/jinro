-- 내 정보 수정: 담임 반은 '현재 학년도' 것만 화면에 반영(다음 학년도 반을 미리 넣어도 3월 전까지는 올해 반 유지)
create or replace function current_school_year() returns int language sql stable as $$
  select case when extract(month from now() at time zone 'Asia/Seoul') >= 3
              then extract(year from now() at time zone 'Asia/Seoul')::int
              else extract(year from now() at time zone 'Asia/Seoul')::int - 1 end
$$;
grant execute on function current_school_year() to authenticated, anon;

create or replace function me() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'role', p.role, 'display_name', p.display_name, 'parent_slot', p.parent_slot,
    'teacher_status', p.teacher_status, 'is_admin', p.is_admin and p.teacher_status = 'active',
    'is_root_admin', p.is_root_admin, 'dept', p.dept, 'student_id', p.student_id,
    'student_no', (select e.student_no from enrollments e where e.student_id = p.student_id order by e.school_year desc limit 1),
    'homeroom', (select h.homeroom from teacher_homerooms h where h.user_id = p.id and h.school_year = current_school_year()))
  from profiles p where p.id = auth.uid()
$$;
grant execute on function me() to authenticated;
