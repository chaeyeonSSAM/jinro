/**
 * 9등급 → 5등급 환산.
 * 5등급 1.00~2.95 구간은 '내신 등급 변환표(5등급→9등급)'의 9등급(평균) 열을 거꾸로 보간함 (DB 함수 to_5grade 와 같은 식).
 * 9등급 4.86(=5등급 2.95)보다 낮은 성적은 표에 없어서, 누적 비율 중앙값 보간식에 이어 붙여 9등급 9.00 = 5등급 5.00 이 되게 외삽함 (가정).
 */
export const TABLE_5 = [1.00, 1.05, 1.10, 1.15, 1.20, 1.25, 1.30, 1.35, 1.40, 1.45, 1.50, 1.55, 1.60, 1.65, 1.70, 1.75, 1.80, 1.85, 1.90, 1.95,
  2.00, 2.05, 2.10, 2.15, 2.20, 2.25, 2.30, 2.35, 2.40, 2.45, 2.50, 2.55, 2.60, 2.65, 2.70, 2.75, 2.80, 2.85, 2.90, 2.95];
export const TABLE_9AVG = [1.18, 1.36, 1.51, 1.63, 1.73, 1.85, 1.95, 2.05, 2.14, 2.25, 2.34, 2.42, 2.48, 2.61, 2.69, 2.79, 2.82, 2.97, 3.06, 3.15,
  3.21, 3.33, 3.40, 3.53, 3.60, 3.68, 3.77, 3.86, 3.97, 4.03, 4.11, 4.20, 4.27, 4.38, 4.45, 4.54, 4.62, 4.71, 4.78, 4.86];
const M9 = [2, 7.5, 17, 31.5, 50, 68.5, 83, 92.5, 98];
const M5 = [5, 22, 50, 78, 95];
function interp(x: number, xs: number[], ys: number[]) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
}
function byPercentile(g9: number) {
  const p = interp(Math.min(9, Math.max(1, g9)), [1, 2, 3, 4, 5, 6, 7, 8, 9], M9);
  return interp(p, M5, [1, 2, 3, 4, 5]);
}
const T9 = TABLE_9AVG[TABLE_9AVG.length - 1], T5 = TABLE_5[TABLE_5.length - 1];
export function to5(g9: number): number {
  if (!(g9 > 0)) return NaN;
  if (g9 <= T9) return interp(g9, TABLE_9AVG, TABLE_5);
  // 표 끝(4.86→2.95)에서 9.00→5.00까지: 백분위 보간식에 이어 붙이고 끝에서 차이가 0이 되게 맞춤
  const off = (T5 - byPercentile(T9)) * (9 - Math.min(9, g9)) / (9 - T9);
  return Math.min(5, byPercentile(g9) + off);
}
/** 5등급 → 9등급(평균) */
export function to9(g5: number): number {
  if (g5 <= T5) return interp(g5, TABLE_5, TABLE_9AVG);
  let lo = T9, hi = 9; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (to5(m) < g5) lo = m; else hi = m; } return (lo + hi) / 2;
}
export const f2 = (x: number) => (Math.round(x * 100) / 100).toFixed(2);

/**
 * 판정: 상대 차이 r = (내 등급 - 70%컷) / 70%컷. 양수면 내 등급이 컷보다 낮음(불리).
 * 경계값은 교사용 대입 프로그램의 실제 판정 2.9만 건을 역산해 맞춤 (관리자 설정으로 3단계에서 DB 이전 예정).
 * 컷이 1.2인데 내가 1.4이면 r = 0.17 → 상향, 컷 3.0에 내가 3.4이면 r = 0.13 → 상향.
 */
export const JUDGE = [
  { k: '과도상향', min: 0.2 }, { k: '상향', min: 0.08 }, { k: '소신', min: -0.0001 },
  { k: '적정', min: -0.07 }, { k: '하향', min: -0.19 }, { k: '과도하향', min: -99 },
];
export function judge(my: number, cut: number): number {
  const r = cut > 0 ? (my - cut) / cut : 0;
  for (let i = 0; i < JUDGE.length; i++) if (r > JUDGE[i].min) return i;
  return JUDGE.length - 1;
}

/**
 * 정시 판정: 내 국수탐 백분위 평균 - 70%컷 백분위 평균 (d, 백분위 점).
 * 경계는 임시 가정값이에요. 정시 입결 자료가 들어오면 실제 결과로 다시 맞춰요.
 */
// 정시 판정: 차이(d = 내 백분위 평균 - 기준)를 기준 높이에 따른 폭(gap)으로 나눔. 상위권일수록 1점 차이가 크다고 봄
// gap = (100 - 기준)/2 + 1  예) 기준 97 → 2.5, 기준 80 → 11
// d/gap 이 이보다 작으면 각각 과도상향, 상향, 소신, 적정, 하향, 그 외 과도하향 (가정값, 광문고 정시 결과가 오면 보정)
export const JUDGE_PCT = [-1.2, -0.5, 0, 0.5, 1.2];
export function judgePct(myPct: number, cutPct: number): number {
  const d = (myPct - cutPct) / ((100 - cutPct) / 2 + 1);
  for (let i = 0; i < JUDGE_PCT.length; i++) if (d < JUDGE_PCT[i]) return i;
  return JUDGE_PCT.length;
}
