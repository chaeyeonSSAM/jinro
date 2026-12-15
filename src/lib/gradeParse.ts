/**
 * 성적 파일 파서. 엑셀 시트를 2차원 배열(rows)로 받아 DB에 보낼 모양으로 바꿈.
 * - 내신(학기말 종합성적): 1행 "과목명(학점)", 2행 "점수/등급/백분/석차". 학번·현재학번·이름 열
 * - 모의고사(전국연합학력평가 실채점): "학년/반/번호/이름" 행 + 다음 행 "원점수/표준점수/백분위/등급/석차"
 * 열 위치는 파일마다 달라서 머리글 글자로 찾음.
 */
export type Cell = string | number | null | undefined;
const txt = (v: Cell) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
const num = (v: Cell): number | null => {
  const s = txt(v).replace(/,/g, '');
  if (!s || s === '-') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const findRow = (rows: Cell[][], pred: (r: string[]) => boolean, max = 10) => {
  for (let i = 0; i < Math.min(max, rows.length); i++) if (pred((rows[i] ?? []).map(txt))) return i;
  return -1;
};
/** 병합된 머리글: 빈칸은 왼쪽 값을 이어받음 */
const fillRight = (r: string[]) => { let cur = ''; return r.map((v) => (v ? (cur = v) : cur)); };

export type SchoolSubject = { name: string; credits: number | null; score: number | null; grade: number | null; pct: number | null; rank_no: number | null; rank_total: number | null };
export type SchoolRow = { student_no: string; current_no: string; name: string; subjects: SchoolSubject[] };
export type ParseResult<T> = { rows: T[]; columns: string[]; skipped: number; warnings: string[] };

const AGG = /(평균|총점|가중|단순|합계)/;

export function parseSchool(rows: Cell[][]): ParseResult<SchoolRow> {
  const h = findRow(rows, (r) => r.includes('이름') && r.some((c) => c.includes('학번')));
  if (h < 0) throw new Error('머리글에서 "학번"과 "이름" 열을 찾지 못했어요. 학기말 종합성적 파일이 맞는지 확인해 주세요.');
  const top = (rows[h] ?? []).map(txt), sub = (rows[h + 1] ?? []).map(txt), topF = fillRight(top);
  const col = (name: string) => top.findIndex((c) => c === name);
  const cNo = col('학번'), cCur = col('현재학번'), cName = col('이름');
  // 과목 묶음: "과목명(학점)" 으로 시작하는 열
  const subjects: { name: string; credits: number | null; cols: Record<string, number> }[] = [];
  top.forEach((c, i) => {
    const m = c.match(/^(.+?)\s*\((\d+(?:\.\d+)?)\)$/);
    if (!m || AGG.test(c)) return;
    const cols: Record<string, number> = {};
    for (let j = i; j < top.length && topF[j] === c; j++) cols[sub[j]] = j;
    subjects.push({ name: m[1].trim(), credits: Number(m[2]), cols });
  });
  if (!subjects.length) throw new Error('"과목명(학점)" 모양의 과목 열을 찾지 못했어요.');
  const out: SchoolRow[] = []; let skipped = 0;
  for (let i = h + 2; i < rows.length; i++) {
    const r = rows[i] ?? []; const name = txt(r[cName]).replace(/\s/g, ''); const no = txt(r[cNo]).replace(/\.0$/, '');
    if (!name || !/^\d{5}$/.test(no)) { if (name || no) skipped++; continue; }
    const subs: SchoolSubject[] = [];
    for (const s of subjects) {
      const score = num(r[s.cols['점수']]), grade = num(r[s.cols['등급']]);
      const rank = txt(r[s.cols['석차']]).match(/^(\d+)?\s*\/\s*(\d+)$/);
      if (score == null && grade == null) continue; // 듣지 않은 과목
      subs.push({ name: s.name, credits: s.credits, score, grade: grade != null && grade >= 1 && grade <= 9 ? Math.round(grade) : null,
        pct: num(r[s.cols['백분']]), rank_no: rank?.[1] ? Number(rank[1]) : null, rank_total: rank ? Number(rank[2]) : null });
    }
    out.push({ student_no: no, current_no: cCur >= 0 ? txt(r[cCur]).replace(/\.0$/, '') : '', name, subjects: subs });
  }
  return { rows: out, columns: subjects.map((s) => `${s.name}(${s.credits})`), skipped, warnings: [] };
}

export type MockScore = { subject: string; raw: number | null; std: number | null; pct: number | null; grade: number | null; rank_no: number | null };
export type MockRow = { student_no: string; name: string; scores: MockScore[] };
/** 영역 이름 통일. 합계 묶음(국수영, 탐구합 등)은 빼고 영역만 */
const AREA: [RegExp, string][] = [[/^국어$/, '국어'], [/^수학$/, '수학'], [/^영어$/, '영어'], [/^한국사$/, '한국사'],
  [/^(사탐|사회탐구)$/, '사회탐구'], [/^(과탐|과학탐구)$/, '과학탐구']];
const METRIC: Record<string, keyof Omit<MockScore, 'subject'>> = { 원점수: 'raw', 표준점수: 'std', 백분위: 'pct', 등급: 'grade', 석차: 'rank_no' };

export function parseMock(rows: Cell[][]): ParseResult<MockRow> {
  const h = findRow(rows, (r) => r.includes('이름') && r.includes('반') && r.includes('번호'));
  if (h < 0) throw new Error('머리글에서 "반, 번호, 이름" 열을 찾지 못했어요. 전국연합학력평가 실채점 파일이 맞는지 확인해 주세요.');
  const top = (rows[h] ?? []).map(txt), sub = (rows[h + 1] ?? []).map((v) => txt(v).replace(/\s/g, ''));
  const topF = fillRight(top);
  const cG = top.indexOf('학년'), cC = top.indexOf('반'), cN = top.indexOf('번호'), cName = top.indexOf('이름');
  const map: { subject: string; metric: keyof Omit<MockScore, 'subject'>; col: number }[] = [];
  topF.forEach((t, j) => {
    const area = AREA.find(([re]) => re.test(t))?.[1]; const metric = METRIC[sub[j]];
    if (area && metric && !map.some((m) => m.subject === area && m.metric === metric)) map.push({ subject: area, metric, col: j });
  });
  if (!map.length) throw new Error('국어·수학·영어 같은 영역 열을 찾지 못했어요.');
  const out: MockRow[] = []; let skipped = 0;
  for (let i = h + 2; i < rows.length; i++) {
    const r = rows[i] ?? []; const name = txt(r[cName]).replace(/\s/g, '');
    const g = num(r[cG]), c = num(r[cC]), n = num(r[cN]);
    if (!name || !g || !c || !n) { if (name) skipped++; continue; }
    const by = new Map<string, MockScore>();
    for (const m of map) {
      const v = num(r[m.col]); if (v == null) continue;
      const s = by.get(m.subject) ?? { subject: m.subject, raw: null, std: null, pct: null, grade: null, rank_no: null };
      (s as any)[m.metric] = m.metric === 'grade' || m.metric === 'rank_no' ? Math.round(v) : v; by.set(m.subject, s);
    }
    out.push({ student_no: `${g}${String(c).padStart(2, '0')}${String(n).padStart(2, '0')}`, name, scores: [...by.values()] });
  }
  return { rows: out, columns: [...new Set(map.map((m) => m.subject))], skipped, warnings: [] };
}

/** 파일 이름에서 학년도·학년·학기(월) 추정: "2026년 2학년 1학기", "2026학년도 1학년 10월" */
export function guessMeta(fileName: string) {
  const y = fileName.match(/(20\d\d)/)?.[1]; const g = fileName.match(/([1-3])\s*학년/)?.[1];
  const sem = fileName.match(/([12])\s*학기/)?.[1]; const mon = fileName.match(/(\d{1,2})\s*월/)?.[1];
  return { year: y ? Number(y) : undefined, grade: g ? Number(g) : undefined, semester: sem ? Number(sem) : undefined,
    month: mon ? Number(mon) : undefined, kind: /모의|학력평가|실채점/.test(fileName) ? 'mock' as const : /종합성적|학기말/.test(fileName) ? 'school' as const : undefined };
}
