// 최근 검색 조건 (브라우저에 계정별로 3건 보관)
export type Recent<T> = { label: string; sub?: string; at: string; v: T };
const KEY = (kind: string, uid?: string | null) => `gm.recent.${kind}.${uid ?? 'guest'}`;

export function loadRecent<T>(kind: string, uid?: string | null): Recent<T>[] {
  try { return JSON.parse(localStorage.getItem(KEY(kind, uid)) ?? '[]'); } catch { return []; }
}
export function pushRecent<T>(kind: string, uid: string | null | undefined, item: Omit<Recent<T>, 'at'>, max = 3): Recent<T>[] {
  const sig = JSON.stringify(item.v);
  const list = [{ ...item, at: new Date().toISOString() }, ...loadRecent<T>(kind, uid).filter((r) => JSON.stringify(r.v) !== sig)].slice(0, max);
  localStorage.setItem(KEY(kind, uid), JSON.stringify(list));
  return list;
}
export const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`;
};
