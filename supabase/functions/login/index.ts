// 로그인: 아이디(별칭)를 계정으로 바꿔 비밀번호 로그인
import { handle, json, fail } from '../_shared/http.ts';
import { admin, anonClient } from '../_shared/supa.ts';
import { aliasOf, isLoginId } from '../_shared/rules.ts';

const WRONG = '아이디 또는 비밀번호가 맞지 않아요.';

Deno.serve(handle(async (b) => {
  const kind = String(b.kind ?? '');
  const id = String(b.id ?? '').trim();
  if (!['student', 'parent', 'teacher'].includes(kind) || !id || typeof b.password !== 'string') return fail(WRONG, 401);
  if (kind !== 'teacher' && !isLoginId(id)) return fail('아이디는 학년도 2자리와 학번 5자리, 7자리 숫자예요.');
  const { data: a } = await admin.from('login_aliases').select('user_id').eq('alias', aliasOf(kind, id, Number(b.slot))).maybeSingle();
  if (!a) return fail(WRONG, 401);
  const { data: u } = await admin.auth.admin.getUserById(a.user_id);
  if (!u.user?.email) return fail(WRONG, 401);
  const { data, error } = await anonClient().auth.signInWithPassword({ email: u.user.email, password: b.password });
  if (error || !data.session) return fail(WRONG, 401);
  return json({ session: data.session });
}));
