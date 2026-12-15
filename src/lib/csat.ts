// 수능 최저 문자열 해석과 충족 판정
// 예) 'X', '3합 7 (탐1), 한국사 4', '4합 5 (탐2)', '2합 5 (탐1), 영어 2'
export type Csat = { kor: number | null; math: number | null; eng: number | null; inq1: number | null; inq2: number | null; hist: number | null };
export type Req = { none: true } | { none: false; n: number; sum: number; tam: 1 | 2; hist: number | null; eng: number | null };

export function parseMin(s: string | null | undefined): Req | null {
  if (s == null) return null;
  if (s.trim() === 'X') return { none: true };
  const m = s.match(/(\d)\s*합\s*(\d+)/);
  if (!m) return null;
  const tam = /탐\s*2/.test(s) ? 2 : 1;
  const h = s.match(/한국사\s*(\d)/);
  const e = s.match(/영어\s*(\d)(?!\s*합)/);
  return { none: false, n: +m[1], sum: +m[2], tam, hist: h ? +h[1] : null, eng: e ? +e[1] : null };
}

/** 국·수·영·탐 중 좋은 n개 합. 탐2는 두 과목 평균 */
export function bestSum(c: Csat, n: number, tam: 1 | 2 = 1): number | null {
  const inq = tam === 2 ? (c.inq1 != null && c.inq2 != null ? (c.inq1 + c.inq2) / 2 : null)
    : [c.inq1, c.inq2].filter((x): x is number => x != null).sort((a, b) => a - b)[0] ?? null;
  const pool = [c.kor, c.math, c.eng, inq].filter((x): x is number => x != null).sort((a, b) => a - b);
  if (pool.length < n) return null;
  return pool.slice(0, n).reduce((a, b) => a + b, 0);
}

export type Check = { state: 'none' | 'ok' | 'no' | 'unknown' | 'nodata'; my?: number | null; text: string };
export function checkMin(s: string | null | undefined, c: Csat | null): Check {
  const r = parseMin(s);
  if (s == null) return { state: 'unknown', text: '요강 대기' };
  if (!r) return { state: 'unknown', text: s };
  if (r.none) return { state: 'none', text: '최저 없음' };
  if (!c) return { state: 'nodata', text: s };
  const my = bestSum(c, r.n, r.tam);
  if (my == null) return { state: 'nodata', text: s };
  const histOk = r.hist == null || (c.hist != null && c.hist <= r.hist);
  const engOk = r.eng == null || (c.eng != null && c.eng <= r.eng);
  return { state: my <= r.sum && histOk && engOk ? 'ok' : 'no', my, text: s };
}
