import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2.50.0';

const URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;

/** service role 클라이언트: RLS를 우회하므로 Edge Function 안에서만 사용 */
export const admin: SupabaseClient = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

/** 비밀번호 로그인용 공개 클라이언트 (요청마다 새로 만듦) */
export function anonClient(): SupabaseClient {
  return createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** 요청한 사람의 프로필. 로그인하지 않았으면 null */
export async function caller(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data.user) return null;
  const { data: p } = await admin.from('profiles').select('*').eq('id', data.user.id).single();
  return p;
}

export async function requireAdmin(req: Request) {
  const p = await caller(req);
  if (!p || !p.is_admin || p.teacher_status !== 'active') return null;
  return p;
}

/** 현재 학년도: 3월부터 새 학년도 */
export function currentSchoolYear(d = new Date()): number {
  const kst = new Date(d.getTime() + 9 * 3600 * 1000);
  return kst.getUTCMonth() + 1 >= 3 ? kst.getUTCFullYear() : kst.getUTCFullYear() - 1;
}
