export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

export function fail(message: string, status = 400): Response {
  return json({ error: message }, status);
}

/** OPTIONS 처리 + JSON 본문 파싱 + 예외를 한국어 오류로 변환 */
export function handle(fn: (body: any, req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return fail('POST만 지원해요', 405);
    try {
      const body = await req.json().catch(() => ({}));
      return await fn(body, req);
    } catch (e) {
      console.error(e);
      return fail('서버에서 오류가 났어요. 잠시 뒤 다시 시도해 주세요.', 500);
    }
  };
}
