import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** .env 가 없으면 화면 상단에 설정 안내를 띄우고 데모 데이터로만 동작 */
export const configured = !!(url && key);
export const supabase = createClient(url || 'http://localhost:54321', key || 'public-anon-key', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gm-compass-auth' },
});

/** Edge Function 호출. 실패하면 서버가 보낸 한국어 오류 문장을 그대로 던짐 */
export async function callFn<T = any>(name: string, body: unknown): Promise<T> {
  if (!configured) throw new Error('Supabase 연결 정보(.env)가 아직 없어요.');
  const { data: s } = await supabase.auth.getSession();
  const res = await fetch(`${url}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: key!,
      Authorization: `Bearer ${s.session?.access_token ?? key}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || '요청을 처리하지 못했어요.');
  return json as T;
}
