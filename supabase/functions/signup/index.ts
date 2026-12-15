// 회원가입: 학생·학부모는 명렬 대조 후 즉시 승인, 교사는 관리자 승인 대기
import { handle, json, fail } from '../_shared/http.ts';
import { admin, anonClient, currentSchoolYear } from '../_shared/supa.ts';
import { validPassword, PASSWORD_RULE, cleanName, isStudentNo, QUESTION_COUNT, syntheticEmail } from '../_shared/rules.ts';

Deno.serve(handle(async (b) => {
  const role = b.role as 'student' | 'parent' | 'teacher';
  if (!['student', 'parent', 'teacher'].includes(role)) return fail('역할을 골라 주세요.');
  const checkOnly = b.check === true; // 1단계 '명렬 확인' 버튼: 계정을 만들지 않고 확인만
  if (!checkOnly && !validPassword(b.password)) return fail(PASSWORD_RULE);
  const answers: string[] = Array.isArray(b.answers) ? b.answers.map((a: unknown) => String(a ?? '')) : [];
  if (!checkOnly && (answers.length !== QUESTION_COUNT || answers.some((a) => !a.trim()))) return fail('확인 질문 10개에 모두 답해 주세요.');

  let profile: Record<string, unknown>;
  let aliases: { alias: string; school_year: number | null }[] = [];
  let homeroom: string | null = null;
  let label: string;

  if (role === 'teacher') {
    const name = cleanName(b.name);
    if (!name) return fail('이름을 입력해 주세요.');
    const { data: dup } = await admin.from('login_aliases').select('alias').eq('alias', name).maybeSingle();
    if (dup) return fail('같은 이름의 교사가 이미 가입되어 있어요. 관리자에게 문의해 주세요.', 409);
    // 최초 관리자 이름: Edge Function 비밀값 ROOT_ADMIN_NAME, 없으면 DB app_settings.root_admin_name
    const { data: rootSetting } = await admin.from('app_settings').select('value').eq('key', 'root_admin_name').maybeSingle();
    const rootName = cleanName(Deno.env.get('ROOT_ADMIN_NAME') || rootSetting?.value || '');
    const { count: rootCount } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('is_root_admin', true);
    const isRoot = !!rootName && name === rootName && (rootCount ?? 0) === 0;
    profile = {
      role, display_name: name, dept: String(b.dept ?? '').slice(0, 40) || null,
      teacher_status: isRoot ? 'active' : 'pending', is_admin: isRoot, is_root_admin: isRoot,
    };
    aliases = [{ alias: name, school_year: null }];
    homeroom = typeof b.homeroom === 'string' && /^[1-3]-\d{1,2}$/.test(b.homeroom) ? b.homeroom : null;
    label = isRoot ? `${name}/관리자` : `${name}/교사`;
  } else {
    const year = Number(b.year);
    const sno = String(b.student_no ?? '');
    const name = cleanName(b.name);
    if (!year || !isStudentNo(sno) || !name) return fail('학년도, 학번, 학생 이름을 확인해 주세요.');
    const { data: enr } = await admin.from('enrollments').select('student_id, status, students!inner(name)')
      .eq('school_year', year).eq('student_no', sno).maybeSingle();
    // deno-lint-ignore no-explicit-any
    if (!enr || enr.status !== 'active' || cleanName((enr as any).students.name) !== name) {
      return fail(`${year}학년도 명렬에서 ${sno} ${name} 학생을 찾지 못했어요. 담임 선생님께 문의해 주세요.`, 404);
    }
    const sid = enr.student_id;
    const { data: existing } = await admin.from('profiles').select('role, parent_slot').eq('student_id', sid);
    let slot: number | null = null;
    if (role === 'student') {
      if (existing?.some((p) => p.role === 'student')) return fail('이미 가입된 학생이에요. 비밀번호를 잊었다면 재설정을 이용해 주세요.', 409);
    } else {
      const used = new Set(existing?.filter((p) => p.role === 'parent').map((p) => p.parent_slot));
      slot = [1, 2].find((s) => !used.has(s)) ?? null;
      if (!slot) return fail('이 학생으로는 학부모 계정 2개가 모두 가입되어 있어요.', 409);
    }
    profile = { role, student_id: sid, parent_slot: slot, display_name: name };
    const { data: all } = await admin.from('enrollments').select('school_year, student_no').eq('student_id', sid);
    aliases = (all ?? []).map((e) => ({
      alias: `${String(e.school_year).slice(2)}${e.student_no}${slot ? `-P${slot}` : ''}`, school_year: e.school_year,
    }));
    label = `${name}/${slot ? `학부모${slot}` : '학생'}`;
  }

  if (checkOnly) return json({ ok: true, label, login_id: aliases[0]?.alias, remaining: role === 'parent' ? 2 - Number(profile.parent_slot) : undefined });

  // 계정 생성 → 프로필 → 별칭 → 확인 질문. 중간에 실패하면 계정을 지움
  const email = syntheticEmail();
  const { data: created, error: cErr } = await admin.auth.admin.createUser({ email, password: b.password, email_confirm: true });
  if (cErr || !created.user) return fail('계정을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.', 500);
  const uid = created.user.id;
  try {
    const { error: pErr } = await admin.from('profiles').insert({ id: uid, ...profile });
    if (pErr) throw pErr; // 동시에 가입한 경우 고유 제약에서 막힘
    const { error: aErr } = await admin.from('login_aliases').insert(aliases.map((a) => ({ ...a, user_id: uid })));
    if (aErr) throw aErr;
    const { error: qErr } = await admin.rpc('set_security_answers', { p_user: uid, p_answers: answers });
    if (qErr) throw qErr;
    if (homeroom) await admin.from('teacher_homerooms').insert({ user_id: uid, school_year: currentSchoolYear(), homeroom });
  } catch (e) {
    console.error(e);
    await admin.auth.admin.deleteUser(uid);
    return fail('가입 중 충돌이 있었어요. 이미 가입되었는지 확인하고 다시 시도해 주세요.', 409);
  }

  const { data: s } = await anonClient().auth.signInWithPassword({ email, password: b.password });
  return json({ ok: true, label, pending: profile.teacher_status === 'pending', session: s.session });
}));
