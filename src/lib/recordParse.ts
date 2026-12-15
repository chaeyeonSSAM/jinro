// 생기부 PDF(나이스 출력본)에서 읽은 글자 배치를 영역별 항목으로 묶고, 항목마다 핵심 활동을 짧게 뽑음
export type PLine = { x: number; y: number; w: number; h: number; t: string };
export type PPage = { width: number; height: number; lines: PLine[] };
export type Entry = { area: '세특' | '창체' | '행특'; grade: number | null; semester: number | null; label: string; text: string; points: string[] };

const C = (s: string) => s.replace(/\s+/g, '');
const SECTION: [RegExp, string][] = [
  [/창의적체험활동상황/, 'chang'], [/세부능력및특기사항/, 'setuk'], [/행동특성및종합의견/, 'haeng'],
  [/교과학습발달상황/, 'grades'], [/(독서활동상황|봉사활동실적|출결상황|수상경력|자격증및인증|인적·?학적사항|학적사항|체육·예술)/, 'skip'],
];
const HEADER = /^(과목|세부능력및특기사항|학년|영역|시간|특기사항|행동특성및종합의견|학기|교과|학점수|원점수\/과목평균.*|성취도.*|석차등급|수강자수|비고|창의적체험활동상황)$/;

/** 줄 이어 붙이기: 나이스 출력은 글자 단위로 줄이 바뀌어서 공백 없이 잇되, 앞줄 끝 공백은 살림 */
const join = (a: string, b: string) => (a ? (/\s$/.test(a) || /^[(\[]/.test(b) ? a + b : a + b) : b);

export function parseRecord(pages: PPage[]): Entry[] {
  const lines: PLine[] = []; let off = 0;
  pages.forEach((p) => { p.lines.forEach((l) => lines.push({ ...l, y: l.y + off })); off += p.height + 20; });
  lines.sort((a, b) => a.y - b.y || a.x - b.x);
  // 본문 칸 시작 x: 긴 줄들의 가장 흔한 시작 위치
  const longX = lines.filter((l) => l.w > 220).map((l) => Math.round(l.x / 4) * 4);
  const freq = new Map<number, number>(); longX.forEach((x) => freq.set(x, (freq.get(x) ?? 0) + 1));
  const contentX = [...freq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 90;

  const out: Entry[] = [];
  let sec = 'skip', grade: number | null = null, cur: Entry | null = null, label = '', labelY = -99;
  const flush = () => { if (cur && cur.text.trim()) out.push(cur); cur = null; };
  for (const l of lines) {
    const c = C(l.t); if (!c) continue;
    const s = SECTION.find(([re]) => re.test(c) && c.length < 30);
    if (s) { flush(); sec = s[1]; label = ''; labelY = -99; continue; }
    const g = c.match(/^\[?([123])학년\]?$/); if (g) { flush(); grade = +g[1]; label = ''; continue; }
    if (sec === 'skip' || sec === 'grades') continue;
    if (HEADER.test(c)) continue;
    const isContent = l.x >= contentX - 6;
    if (!isContent) {
      if (/^[학년시간영역과목]$/.test(c)) continue; // 세로로 쪼개진 머리글 글자
      // 왼쪽 칸(과목명, 학년, 영역, 시간). 바로 윗줄 왼쪽 칸에 이어지면 같은 항목, 떨어져 있으면 새 항목
      const cont = label && l.y - labelY < 22;
      if (!cont) { flush(); label = ''; }
      label = cont && /^\d+$/.test(c) && sec === 'setuk' ? label + c : (label ? label + ' ' : '') + l.t.trim();
      labelY = l.y;
      if (cur) cur.label = label;
      continue;
    }
    if (!cur) cur = { area: sec === 'setuk' ? '세특' : sec === 'chang' ? '창체' : '행특', grade, semester: null, label, text: '', points: [] };
    cur.text = join(cur.text, l.t);
  }
  flush();
  // 왼쪽 칸 정리: 창체는 학년·영역·시간, 행특은 학년
  const res: Entry[] = [];
  for (const e of out) {
    let lab = e.label.replace(/\s+/g, ' ').trim(), gr = e.grade;
    if (e.area !== '세특') {
      const m = lab.match(/^([123])\b/); if (m) { gr = +m[1]; lab = lab.slice(1).trim(); }
      lab = lab.replace(/\s*\d+\s*$/, '').replace(/·\s+/g, '·').trim();
      if (e.area === '창체') lab = /자율|자치/.test(lab) ? '자율·자치활동' : /동아리/.test(lab) ? '동아리활동' : /진로/.test(lab) ? '진로활동' : /봉사/.test(lab) ? '봉사활동' : lab || '창체';
      if (e.area === '행특') lab = '행동특성';
    }
    // 학기 표시가 있으면 나눔
    const parts = e.text.split(/\((\d)학기\)/);
    if (parts.length > 1) {
      for (let i = 1; i < parts.length; i += 2) { const t = parts[i + 1].trim(); if (t) res.push({ ...e, grade: gr, label: lab, semester: +parts[i], text: t, points: summarize(t) }); }
      if (parts[0].trim()) res.unshift({ ...e, grade: gr, label: lab, text: parts[0].trim(), points: summarize(parts[0]) });
    } else res.push({ ...e, grade: gr, label: lab, text: e.text.trim(), points: summarize(e.text) });
  }
  return res;
}

const ACT = '(고안|설계|제작|탐구|분석|조사|구현|개발|제안|발표|실험|비교|정리|작성|토론|해결|측정|시각화|수집|예측|기획|모델링|코딩|증명|적용|탐색|제시|도출|개선|운영|참여|주도|해석|계산|추론|검증|발견|구성)';
/** 문장에서 '무엇을 했는지'만 짧게: 따옴표 주제 + 활동 동사로 끝나는 구절 */
export function summarize(text: string, max = 3): string[] {
  const out: string[] = [];
  const add = (s: string) => { s = s.replace(/\s+/g, ' ').trim(); if (s.length >= 6 && !out.some((x) => x.includes(s) || s.includes(x))) out.push(s); };
  const clauses = text.split(/(?<=[.。])\s*|(?:하고|하며|하여|한 뒤|한 후|하면서|했으며|하였으며|하였고)\s*/);
  for (const cl of clauses) {
    const m = cl.match(new RegExp(`(.{0,40}?)${ACT}`));
    if (!m) continue;
    let head = m[1].replace(/^.*?(?:에서|통해|위해|대해|단원|시간|수업)\s+/, '').replace(/^(또한|특히|이후|그리고|이를|이에)\s*/, '');
    if (head.length > 34) head = head.slice(head.length - 34).replace(/^\S*\s/, '');
    add(`${head}${m[2]}`);
    if (out.length >= max) break;
  }
  if (!out.length) { const first = text.split(/(?<=[.。])\s*/)[0]; add(first.length > 50 ? first.slice(0, 50) + '…' : first); }
  return out.slice(0, max);
}

const STOP = new Set(['학생', '활동', '수업', '능력', '과정', '내용', '모습', '자신', '태도', '이해', '생각', '의견', '바탕', '다양', '친구', '결과', '경우', '대한', '통해', '위해', '관련', '학습', '시간', '부분', '사용', '이를', '또한', '특히', '함께', '우수', '뛰어남', '보임', '돋보임', '성실', '적극적', '주제']);
const JOSA = /(으로부터|에서부터|으로서|으로써|에게서|에서|에게|으로|부터|까지|처럼|보다|이라는|라는|이며|이고|하는|하여|하고|하며|하게|하기|했음|하였|하고|한|할|함|을|를|이|가|은|는|의|에|와|과|도|로|만)$/;
/** 전체 키워드(자주 나온 낱말) */
export function keywords(entries: Entry[], n = 24): [string, number][] {
  const m = new Map<string, number>();
  entries.filter((e) => e.area !== '행특').forEach((e) => {
    e.text.replace(/[^가-힣A-Za-z0-9\s]/g, ' ').split(/\s+/).forEach((w) => {
      let k = w.replace(JOSA, ''); k = k.replace(JOSA, '');
      if (k.length < 2 || STOP.has(k) || /^\d+$/.test(k)) return;
      m.set(k, (m.get(k) ?? 0) + 1);
    });
  });
  return [...m.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, n);
}
