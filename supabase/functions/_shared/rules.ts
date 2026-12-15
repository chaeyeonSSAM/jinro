export const PASSWORD_RULE = '비밀번호는 8자 이상이고 영문과 숫자를 함께 넣어야 해요.';
export function validPassword(pw: unknown): pw is string {
  return typeof pw === 'string' && pw.length >= 8 && pw.length <= 72 && /[a-z]/i.test(pw) && /\d/.test(pw);
}
export const cleanName = (s: unknown) => String(s ?? '').replace(/\s/g, '');
export const isStudentNo = (s: unknown) => /^[1-3]\d{4}$/.test(String(s ?? ''));
export const isLoginId = (s: unknown) => /^\d{7}$/.test(String(s ?? ''));
export const QUESTION_COUNT = 10;

/** 로그인 아이디 → 별칭 키 */
export function aliasOf(kind: string, id: string, slot?: number): string {
  if (kind === 'teacher') return cleanName(id);
  return kind === 'parent' ? `${id}-P${slot === 2 ? 2 : 1}` : id;
}
export const syntheticEmail = () => `${crypto.randomUUID()}@users.gwangmun.invalid`;
