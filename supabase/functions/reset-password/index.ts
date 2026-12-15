// 비밀번호 재설정: step=questions 로 질문 번호 3개를 받고, step=verify 로 답과 새 비밀번호를 보냄
import { handle, json, fail } from '../_shared/http.ts';
import { admin } from '../_shared/supa.ts';
import { aliasOf, validPassword, PASSWORD_RULE, QUESTION_COUNT } from '../_shared/rules.ts';

function pick3(): number[] {
  const all = Array.from({ length: QUESTION_COUNT }, (_, i) => i + 1);
  for (let i = all.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, 3).sort((x, y) => x - y);
}

Deno.serve(handle(async (b) => {
  const alias = aliasOf(String(b.kind ?? ''), String(b.id ?? '').trim(), Number(b.slot));
  if (!alias) return fail('아이디를 입력해 주세요.');

  if (b.step === 'questions') {
    // 없는 아이디여도 같은 모양으로 답해서 가입 여부를 드러내지 않음
    return json({ questions: pick3() });
  }

  if (b.step === 'verify') {
    const { data: locked } = await admin.rpc('reset_locked', { p_alias: alias });
    if (locked) return fail('5번 틀려서 30분 동안 잠겼어요. 담임 선생님이나 관리자에게 초기화를 요청할 수 있어요.', 429);
    if (!validPassword(b.newPassword)) return fail(PASSWORD_RULE);
    const nos: number[] = Array.isArray(b.questions) ? b.questions.map(Number) : [];
    const answers: string[] = Array.isArray(b.answers) ? b.answers.map(String) : [];
    if (nos.length !== 3 || new Set(nos).size !== 3 || nos.some((n) => !(n >= 1 && n <= QUESTION_COUNT))) return fail('질문을 다시 받아 주세요.');
    const { data: a } = await admin.from('login_aliases').select('user_id').eq('alias', alias).maybeSingle();
    let ok = false;
    if (a) {
      const { data } = await admin.rpc('verify_security_answers', { p_user: a.user_id, p_nos: nos, p_answers: answers });
      ok = data === true;
    }
    await admin.from('reset_attempts').insert({ alias, ok });
    if (!ok || !a) return fail('답이 맞지 않아요. 다시 확인해 주세요.', 401);
    const { error } = await admin.auth.admin.updateUserById(a.user_id, { password: b.newPassword });
    if (error) return fail('비밀번호를 바꾸지 못했어요.', 500);
    return json({ ok: true });
  }
  return fail('잘못된 요청이에요.');
}));
