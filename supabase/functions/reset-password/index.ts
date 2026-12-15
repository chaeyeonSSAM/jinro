// 비밀번호 재설정: step=questions 로 가입 때 고른 질문 번호를 받고, step=verify 로 답과 새 비밀번호를 보냄
import { handle, json, fail } from '../_shared/http.ts';
import { admin } from '../_shared/supa.ts';
import { aliasOf, validPassword, PASSWORD_RULE, QUESTION_COUNT } from '../_shared/rules.ts';

/** 없는 아이디에도 늘 같은 질문을 보여 줘서 가입 여부를 드러내지 않음 */
async function decoyQuestion(alias: string): Promise<number> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gm-decoy:' + alias)));
  return (h[0] % QUESTION_COUNT) + 1;
}

Deno.serve(handle(async (b) => {
  const alias = aliasOf(String(b.kind ?? ''), String(b.id ?? '').trim(), Number(b.slot));
  if (!alias) return fail('아이디를 입력해 주세요.');

  if (b.step === 'questions') {
    const { data: a } = await admin.from('login_aliases').select('user_id').eq('alias', alias).maybeSingle();
    const { data: q } = a ? await admin.from('security_answers').select('question_no').eq('user_id', a.user_id).limit(1).maybeSingle() : { data: null };
    return json({ question: q?.question_no ?? await decoyQuestion(alias) });
  }

  if (b.step === 'verify') {
    const { data: locked } = await admin.rpc('reset_locked', { p_alias: alias });
    if (locked) return fail('5번 틀려서 30분 동안 잠겼어요. 담임 선생님이나 관리자에게 초기화를 요청할 수 있어요.', 429);
    if (!validPassword(b.newPassword)) return fail(PASSWORD_RULE);
    const no = Number(b.question);
    const answer = String(b.answer ?? '');
    if (!(no >= 1 && no <= QUESTION_COUNT) || !answer.trim()) return fail('질문에 답해 주세요.');
    const { data: a } = await admin.from('login_aliases').select('user_id').eq('alias', alias).maybeSingle();
    let ok = false;
    if (a) {
      const { data } = await admin.rpc('verify_security_answers', { p_user: a.user_id, p_nos: [no], p_answers: [answer] });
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
