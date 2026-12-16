// 내 정보 수정: 현재 비밀번호를 다시 확인한 뒤 본인 정보만 바꿈
// - 모든 회원: 비밀번호, 확인 질문
// - 교사: 부서, 학년도별 담임 반(올해·다음 학년도)
import { handle, json, fail } from '../_shared/http.ts';
import { admin, anonClient, caller, currentSchoolYear } from '../_shared/supa.ts';
import { validPassword, PASSWORD_RULE, QUESTION_COUNT } from '../_shared/rules.ts';

const DEPT_MAX = 40;

Deno.serve(handle(async (b, req) => {
  const me = await caller(req);
  if (!me) return fail('로그인이 필요해요.', 401);
  const year = currentSchoolYear();

  if (b.action !== 'verify' && b.action !== 'update') return fail('알 수 없는 요청이에요.');

  // 1) 현재 비밀번호 확인 (verify: 화면 잠금 해제, update: 저장할 때 다시 확인)
  if (typeof b.current_password !== 'string' || !b.current_password) return fail('현재 비밀번호를 입력해 주세요.');
  const { data: u } = await admin.auth.admin.getUserById(me.id);
  if (!u.user?.email) return fail('계정 정보를 찾지 못했어요.', 404);
  const { error: sErr } = await anonClient().auth.signInWithPassword({ email: u.user.email, password: b.current_password });
  if (sErr) return fail('현재 비밀번호가 맞지 않아요.', 401);

  if (b.action === 'verify') {
    const [{ data: hr }, { data: q }] = await Promise.all([
      admin.from('teacher_homerooms').select('school_year, homeroom').eq('user_id', me.id).in('school_year', [year, year + 1]),
      admin.from('security_answers').select('question_no').eq('user_id', me.id).maybeSingle(),
    ]);
    return json({ year, role: me.role, dept: me.dept, homerooms: hr ?? [], question_no: q?.question_no ?? null });
  }

  // 2) 입력값 검사(하나라도 틀리면 아무것도 바꾸지 않음)
  const changes: string[] = [];
  let newPw: string | null = null;
  if (b.new_password) {
    if (!validPassword(b.new_password)) return fail(PASSWORD_RULE);
    if (b.new_password === b.current_password) return fail('새 비밀번호가 지금 비밀번호와 같아요.');
    newPw = b.new_password;
  }
  let q: { no: number; answer: string } | null = null;
  if (b.question_no) {
    const no = Number(b.question_no);
    const answer = String(b.answer ?? '');
    if (!(no >= 1 && no <= QUESTION_COUNT) || !answer.trim()) return fail('확인 질문을 고르고 답을 입력해 주세요.');
    q = { no, answer };
  }
  let dept: string | null | undefined;
  const homerooms: { school_year: number; homeroom: string | null }[] = [];
  if (me.role === 'teacher') {
    if (typeof b.dept === 'string') dept = b.dept.trim().slice(0, DEPT_MAX) || null;
    if (Array.isArray(b.homerooms)) {
      for (const h of b.homerooms) {
        const sy = Number(h?.school_year);
        if (sy !== year && sy !== year + 1) return fail('담임 반은 올해와 다음 학년도만 바꿀 수 있어요.');
        const v = h?.homeroom == null || h.homeroom === '' ? null : String(h.homeroom);
        if (v !== null && !/^[1-3]-\d{1,2}$/.test(v)) return fail('담임 반 형식이 맞지 않아요.');
        homerooms.push({ school_year: sy, homeroom: v });
      }
    }
  }

  // 3) 반영
  if (dept !== undefined && dept !== me.dept) {
    const { error } = await admin.from('profiles').update({ dept }).eq('id', me.id);
    if (error) throw error;
    changes.push('부서');
  }
  if (homerooms.length) {
    const { data: cur } = await admin.from('teacher_homerooms').select('school_year, homeroom').eq('user_id', me.id);
    for (const h of homerooms) {
      const before = cur?.find((c) => c.school_year === h.school_year)?.homeroom ?? null;
      if (before === h.homeroom) continue;
      if (h.homeroom === null) {
        await admin.from('teacher_homerooms').delete().eq('user_id', me.id).eq('school_year', h.school_year);
      } else {
        const { error } = await admin.from('teacher_homerooms').upsert({ user_id: me.id, school_year: h.school_year, homeroom: h.homeroom });
        if (error) throw error;
      }
      changes.push(`${h.school_year}학년도 담임`);
    }
  }
  if (q) {
    const { error } = await admin.rpc('set_security_answer', { p_user: me.id, p_no: q.no, p_answer: q.answer });
    if (error) throw error;
    changes.push('확인 질문');
  }
  if (newPw) {
    const { error } = await admin.auth.admin.updateUserById(me.id, { password: newPw });
    if (error) throw error;
    changes.push('비밀번호');
  }
  return json({ ok: true, changes });
}));
