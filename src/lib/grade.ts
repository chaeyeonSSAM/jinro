/** 9등급 → 5등급 단순 환산: 등급 중앙 누적백분위를 이어 붙여 보간 (DB 함수 to_5grade 와 같은 식) */
const M9 = [2, 7.5, 17, 31.5, 50, 68.5, 83, 92.5, 98];
const M5 = [5, 22, 50, 78, 95];
function interp(x: number, xs: number[], ys: number[]) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
}
export function to5(g9: number): number {
  const p = interp(Math.min(9, Math.max(1, g9)), [1, 2, 3, 4, 5, 6, 7, 8, 9], M9);
  return Math.max(1, Math.min(5, interp(p, M5, [1, 2, 3, 4, 5])));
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
