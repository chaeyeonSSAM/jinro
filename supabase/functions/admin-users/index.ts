// 관리자: 교사 승인·해제, 관리자 지정, 임시 비밀번호 발급
import { handle, json, fail } from '../_shared/http.ts';
import { admin, requireAdmin, caller } from '../_shared/supa.ts';

function tempPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint32Array(10));
  const s = Array.from(r, (x) => chars[x % chars.length]).join('');
  return s.slice(0, 6) + String(r[0] % 90 + 10) + s.slice(6, 8);
}

Deno.serve(handle(async (b, req) => {
  const action = String(b.action ?? '');

  // 담임은 자기 반 학생·학부모 비밀번호를 초기화할 수 있음 (관리자는 전원)
  if (action === 'reset_password') {
    const me = await caller(req);
    if (!me || me.role !== 'teacher' || me.teacher_status !== 'active') return fail('권한이 없어요.', 403);
    const { data: target } = await admin.from('profiles').select('id, role, student_id, is_root_admin').eq('id', b.id).single();
    if (!target) return fail('사용자를 찾지 못했어요.', 404);
    if (target.is_root_admin && target.id !== me.id) return fail('최초 관리자의 비밀번호는 바꿀 수 없어요.', 403);
    if (!me.is_admin) {
      const { data: hr } = await admin.from('teacher_homerooms').select('homeroom, school_year').eq('user_id', me.id).order('school_year', { ascending: false }).limit(1).maybeSingle();
      const { data: enr } = await admin.from('enrollments').select('grade, class_no').eq('student_id', target.student_id ?? '').eq('school_year', hr?.school_year ?? 0).maybeSingle();
      if (!hr || !enr || `${enr.grade}-${enr.class_no}` !== hr.homeroom) return fail('담임반 학생만 초기화할 수 있어요.', 403);
    }
    const pw = tempPassword();
    const { error } = await admin.auth.admin.updateUserById(target.id, { password: pw });
    if (error) return fail('초기화하지 못했어요.', 500);
    return json({ ok: true, tempPassword: pw });
  }

  const me = await requireAdmin(req);
  if (!me) return fail('관리자만 할 수 있어요.', 403);

  if (action === 'list_teachers') {
    const { data } = await admin.from('profiles')
      .select('id, display_name, dept, teacher_status, is_admin, is_root_admin, created_at, teacher_homerooms(homeroom, school_year)')
      .eq('role', 'teacher').order('created_at');
    return json({ teachers: data ?? [] });
  }

  const { data: t } = await admin.from('profiles').select('id, role, teacher_status, is_admin, is_root_admin').eq('id', b.id).single();
  if (!t || t.role !== 'teacher') return fail('교사를 찾지 못했어요.', 404);
  if (t.is_root_admin) return fail('최초 관리자는 바꿀 수 없어요.', 403);

  const set = async (v: Record<string, unknown>) => {
    const { error } = await admin.from('profiles').update(v).eq('id', t.id);
    return error ? fail('저장하지 못했어요.', 500) : json({ ok: true });
  };
  switch (action) {
    case 'approve': return set({ teacher_status: 'active' });
    case 'revoke': return set({ teacher_status: 'revoked', is_admin: false });
    case 'set_admin':
      if (b.value && t.teacher_status !== 'active') return fail('승인된 교사만 관리자로 지정할 수 있어요.');
      return set({ is_admin: !!b.value });
    case 'reject': {
      if (t.teacher_status !== 'pending') return fail('승인 대기 중인 요청만 거절할 수 있어요.');
      await admin.auth.admin.deleteUser(t.id); // profiles, aliases는 cascade
      return json({ ok: true });
    }
  }
  return fail('알 수 없는 요청이에요.');
}));
