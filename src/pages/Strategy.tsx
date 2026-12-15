import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Save, Target, User, Users, LoaderCircle, ClipboardList } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useUi } from '../lib/ui';
import { useGradeSummary } from '../components/GradeView';
import { JUDGE, judge, f2 } from '../lib/grade';
import { bestSum, checkMin, Csat } from '../lib/csat';

const KINDS = ['상향', '소신', '적정', '하향'] as const;
type Kind = (typeof KINDS)[number];
const KIDX: Record<Kind, number> = { 상향: 1, 소신: 2, 적정: 3, 하향: 4 };
const CHIP: Record<Kind, string> = { 상향: 'j-1', 소신: 'j-2', 적정: 'j-3', 하향: 'j-4' };
const SUBJ: [keyof Csat, string][] = [['kor', '국어'], ['math', '수학'], ['eng', '영어'], ['inq1', '탐구1'], ['inq2', '탐구2'], ['hist', '한국사']];
const ORDER = ['인문사회', '경영경제', '교육', '자연과학', '공학', '의약보건', '예체능', '기타'];
const AREA: Record<string, string[] | null> = { 수도권: ['서울', '경기', '인천'], 서울: ['서울'], 전국: null };
// 일반 학생이 지원하기 어려운 자격 제한 전형
const SPECIAL = /특성화|농어촌|정원외|기회균형|고른기회|기초|차상위|저소득|사회배려|배려대상|장애|특수교육|재직자|북한이탈|다문화|서해|만학|보훈|유공|군인|자립|특기자|체육|실기|사이버국방|군사학|국방|평생학습|성인|섬|도서벽지|지역인재|대안학교|사회통합|검정고시|선교|목회|신학|종교|기독교|탈북|새터민|아동복지|소년소녀|한부모|다자녀|의사상자|환경미화|순직|직업|산업체/;
const thisYear = () => { const d = new Date(); return d.getMonth() + 1 >= 3 ? d.getFullYear() : d.getFullYear() - 1; };
const emptyCsat = (): Csat => ({ kor: null, math: null, eng: null, inq1: null, inq2: null, hist: null });

type E = { student_id: string; student_no: string; grade: number; class_no: number; number: number; students: { name: string } };
type M = { exam_date: string; grade_level: number; month: number; school_year: number; subject: string; grade: number | null };
type Row = { id: string; univ: string; region: string; type: string; track: string; dept: string; major_m: string; quota: number | null;
  comp_rate: number | null; cut70_5: number | null; csat_min: string | null; interview: string | null; method: string | null };

/** 모의고사 한 회(또는 여러 회 평균)에서 국·수·영·탐1·탐2·한국사 등급 */
function fromMocks(list: M[]): Csat {
  const avg = (subj: string) => { const v = list.filter((m) => m.subject === subj && m.grade != null).map((m) => m.grade!); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const inq = [avg('사회탐구'), avg('과학탐구')].filter((x): x is number => x != null).sort((a, b) => a - b);
  return { kor: avg('국어'), math: avg('수학'), eng: avg('영어'), inq1: inq[0] ?? null, inq2: inq[1] ?? null, hist: avg('한국사') };
}

export default function Strategy() {
  const { me } = useAuth();
  const { toast } = useUi();
  const teacher = me?.role === 'teacher';

  // 교사: 학년-반-학생 고르기
  const myHr = me?.homeroom?.split('-').map(Number);
  const [grade, setGrade] = useState(myHr?.[0] ?? 2);
  const [cls, setCls] = useState(myHr?.[1] ?? 1);
  const [roster, setRoster] = useState<E[]>([]);
  const [pick, setPick] = useState<string>('');
  useEffect(() => {
    if (!teacher) return;
    supabase.from('enrollments').select('student_id, student_no, grade, class_no, number, students(name)')
      .eq('school_year', thisYear()).eq('grade', grade).eq('status', 'active').order('class_no').order('number')
      .then(({ data }) => setRoster((data as unknown as E[]) ?? []));
  }, [teacher, grade]);
  const classes = useMemo(() => [...new Set(roster.map((r) => r.class_no))].sort((a, b) => a - b), [roster]);
  const inClass = roster.filter((r) => r.class_no === cls);
  useEffect(() => { if (teacher && !inClass.some((r) => r.student_id === pick)) setPick(inClass[0]?.student_id ?? ''); }, [teacher, cls, roster]); // eslint-disable-line
  const sid = teacher ? pick : me?.student_id ?? '';
  const who = teacher ? inClass.find((r) => r.student_id === pick) : null;

  // 내신 5등급
  const summary = useGradeSummary(sid || null);
  const [myS, setMyS] = useState('');
  useEffect(() => { setMyS(summary?.avg_core != null ? Number(summary.avg_core).toFixed(2) : ''); }, [summary, sid]);
  const my = parseFloat(myS);

  // 모의고사 → 수능 예상 등급
  const [mocks, setMocks] = useState<M[]>([]);
  const [exam, setExam] = useState('recent3');
  const [csat, setCsat] = useState<Csat>(emptyCsat());
  const [saved, setSaved] = useState<{ updated_at: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    setMocks([]); setSaved(null); setCsat(emptyCsat()); setDirty(false);
    if (!sid) return;
    Promise.all([
      supabase.from('mock_exams').select('exam_date, grade_level, month, school_year, subject, grade').eq('student_id', sid).order('exam_date'),
      supabase.from('csat_targets').select('*').eq('student_id', sid).maybeSingle(),
    ]).then(([m, t]) => {
      const list = (m.data as M[]) ?? []; setMocks(list);
      if (t.data) { const d = t.data as Csat & { updated_at: string }; setCsat({ kor: d.kor, math: d.math, eng: d.eng, inq1: d.inq1, inq2: d.inq2, hist: d.hist }); setSaved(d); }
      else setCsat(fromMocks(lastN(list, 3)));
    });
  }, [sid]);
  const exams = useMemo(() => [...new Set(mocks.map((m) => m.exam_date))].sort().reverse(), [mocks]);
  const label = (d: string) => { const m = mocks.find((x) => x.exam_date === d)!; return `${m.grade_level}학년 ${m.month}월`; };
  const fromExam = (key: string) => fromMocks(key === 'recent3' ? lastN(mocks, 3) : key === 'latest' ? lastN(mocks, 1) : mocks.filter((m) => m.exam_date === key));
  const applyExam = (key: string) => { setExam(key); setCsat(fromExam(key)); setDirty(true); };
  const setOne = (k: keyof Csat, v: string) => { const n = parseInt(v, 10); setCsat({ ...csat, [k]: n >= 1 && n <= 9 ? n : null }); setDirty(true); };
  const save = async () => {
    const { error } = await supabase.from('csat_targets').upsert({ student_id: sid, ...csat, updated_at: new Date().toISOString() });
    if (error) { toast('저장하지 못했어요'); return; }
    setSaved({ updated_at: new Date().toISOString() }); setDirty(false); toast('수능 예상 등급을 저장했어요');
  };
  const sums = [2, 3, 4].map((n) => bestSum(csat, n));

  // 조합·조건
  const [mix, setMix] = useState<Record<Kind, number>>({ 상향: 2, 소신: 1, 적정: 2, 하향: 1 });
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  const slots = KINDS.flatMap((k) => Array(mix[k]).fill(k) as Kind[]);
  const [tree, setTree] = useState<[string, string[]][]>([]);
  const [major, setMajor] = useState<Set<string>>(new Set(['컴퓨터·SW·AI']));
  const [area, setArea] = useState('수도권');
  const [types, setTypes] = useState(new Set(['교과', '종합']));
  const [interview, setInterview] = useState('괜찮음');
  const [minOnly, setMinOnly] = useState(false);
  const [general, setGeneral] = useState(true);
  useEffect(() => {
    supabase.from('univ_tree').select('*').then(({ data }) => {
      const m = new Map<string, string[]>();
      (data ?? []).forEach((r: { major_l: string; major_m: string }) => { if (!m.has(r.major_l)) m.set(r.major_l, []); m.get(r.major_l)!.push(r.major_m); });
      setTree(ORDER.filter((k) => m.has(k)).map((k) => [k, m.get(k)!.sort((a, b) => a.localeCompare(b, 'ko'))]));
    });
  }, []);
  const toggle = <T,>(s: Set<T>, v: T) => { const n = new Set(s); n.has(v) ? n.delete(v) : n.add(v); return n; };

  // 추천
  type Pick = { kind: Kind; r: Row; ratio: number; min: ReturnType<typeof checkMin> };
  const [result, setResult] = useState<{ picks: (Pick | null)[]; alts: Record<Kind, Pick[]>; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!(my >= 1 && my <= 5)) { toast('내신 등급을 먼저 넣어 주세요'); return; }
    if (!major.size || !types.size) { toast('계열과 전형을 하나 이상 골라 주세요'); return; }
    setBusy(true);
    let q = supabase.from('univ_rows').select('id,univ,region,type,track,dept,major_m,quota,comp_rate,cut70_5,csat_min,interview,method')
      .in('type', [...types]).in('major_m', [...major]).gte('cut70_5', +(my * 0.7).toFixed(2)).lte('cut70_5', +(my * 1.35).toFixed(2)).limit(1000);
    if (AREA[area]) q = q.in('region', AREA[area]!);
    const { data } = await q; setBusy(false);
    const rows = ((data ?? []) as Row[]).filter((r) => r.cut70_5 != null);
    const cands = rows.map((r) => ({ r, j: judge(my, Number(r.cut70_5)), ratio: (my - Number(r.cut70_5)) / Number(r.cut70_5), min: checkMin(r.csat_min, csat) }))
      .filter((c) => !(interview === '피하고 싶음' && c.r.interview && !/없음/.test(c.r.interview)))
      .filter((c) => !(minOnly && c.min.state === 'no'))
      .filter((c) => !(general && SPECIAL.test(c.r.track)));
    // 같은 판정 안에서는 최저 충족 > 최저 없음 > 요강 대기 > 미충족, 그다음 경쟁률 낮은 순
    const rank = { ok: 0, none: 1, unknown: 2, nodata: 2, no: 3 } as const;
    const alts = {} as Record<Kind, Pick[]>;
    KINDS.forEach((k) => {
      alts[k] = cands.filter((c) => c.j === KIDX[k]).sort((a, b) => rank[a.min.state] - rank[b.min.state] || (a.r.comp_rate ?? 99) - (b.r.comp_rate ?? 99))
        .map((c) => ({ kind: k, r: c.r, ratio: c.ratio, min: c.min }));
    });
    const used = new Set<string>(); const idx: Record<Kind, number> = { 상향: 0, 소신: 0, 적정: 0, 하향: 0 };
    const picks = slots.map((k) => { // 한 대학은 한 장만
      const list = alts[k]; while (idx[k] < list.length && used.has(list[idx[k]].r.univ)) idx[k]++;
      const p = list[idx[k]] ?? null; if (p) { used.add(p.r.univ); idx[k]++; } return p;
    });
    setResult({ picks, alts, n: cands.length });
  };

  const minChip = (m: ReturnType<typeof checkMin>) => m.state === 'ok' ? <span className="chip ok">충족 · 내 {fmt(m.my)}</span>
    : m.state === 'no' ? <span className="chip r">미충족 · 내 {fmt(m.my)}</span>
    : m.state === 'none' ? <span className="chip g">최저 없음</span>
    : m.state === 'nodata' ? <span className="chip w">모의 성적 필요</span> : <span className="mute small">요강 대기</span>;

  return (
    <div className="wrap" style={{ paddingBottom: 40 }}>
      <div className="page-h"><div><h1 style={{ fontSize: 32 }}>고3 원서 전략</h1><p className="mute" style={{ marginTop: 6 }}>내신과 모의고사 성적으로 수시 6장 조합을 짜 봐요. 최종 결정은 꼭 담임 선생님과 상담하세요.</p></div></div>

      {teacher && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3><Users size={20} />학생 선택</h3>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
            <div><label className="f" htmlFor="sg">학년</label><select className="in" id="sg" value={grade} onChange={(e) => setGrade(+e.target.value)}>{[1, 2, 3].map((g) => <option key={g} value={g}>{g}학년</option>)}</select></div>
            <div><label className="f" htmlFor="sc">반</label><select className="in" id="sc" value={cls} onChange={(e) => setCls(+e.target.value)}>{classes.map((c) => <option key={c} value={c}>{c}반</option>)}</select></div>
            <div style={{ flex: '1 1 220px' }}><label className="f" htmlFor="ss">학생</label><select className="in" id="ss" value={pick} onChange={(e) => setPick(e.target.value)}>
              {inClass.map((r) => <option key={r.student_id} value={r.student_id}>{r.number}번 {r.students?.name}</option>)}</select></div>
          </div>
        </div>
      )}
      {!sid && !teacher && <div className="gate" style={{ marginBottom: 16 }}><span className="big"><User /></span><div><b>학생 계정과 연결된 성적이 없어요</b><p className="mute small" style={{ marginTop: 4 }}>내신 등급을 직접 넣어서 미리 볼 수 있어요.</p></div></div>}

      <div className="two">
        <div className="card">
          <h3><ClipboardList size={20} />{who ? `${who.number}번 ${who.students?.name}` : '내'} 성적</h3>
          <label className="f" htmlFor="my5">내신 5등급 평균 (국영수사과)</label>
          <input className="in" id="my5" type="number" step="0.01" min="1" max="5" value={myS} onChange={(e) => setMyS(e.target.value)} placeholder="예) 2.10" />
          <p className="hint">{summary?.avg_core != null ? `올라온 성적 ${summary.terms}개 학기 기준이에요. 바꿔서 미리 볼 수 있어요.` : '올라온 내신이 없어요. 직접 넣어 주세요.'}</p>

          <label className="f" htmlFor="ex">수능 예상 등급 (모의고사 기준)</label>
          <select className="in" id="ex" value={exam} onChange={(e) => applyExam(e.target.value)} disabled={!exams.length}>
            <option value="recent3">최근 3회 평균</option><option value="latest">가장 최근 시험</option>
            {exams.map((d) => <option key={d} value={d}>{label(d)}</option>)}
          </select>
          <div className="csat-grid">
            {SUBJ.map(([k, t]) => <label key={k}><span>{t}</span><input className="in" type="number" min="1" max="9" value={csat[k] ?? ''} onChange={(e) => setOne(k, e.target.value)} /></label>)}
          </div>
          <div className="kpis" style={{ marginTop: 12 }}>
            {[2, 3, 4].map((n, i) => <div className="kpi" key={n}><span>{n}합 (국수영탐1 중)</span><b>{fmt(sums[i])}</b></div>)}
          </div>
          <p className="hint">{!mocks.length ? '올라온 모의고사가 없어요. 등급을 직접 넣어 주세요.' : saved && !dirty ? `저장된 값이에요 (${saved.updated_at.slice(0, 10)}). 시험을 다시 고르면 모의고사 값으로 바뀌어요.` : '숫자를 고친 뒤 저장하면 다음에도 이 값으로 계산해요.'}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button className="btn p" onClick={save} disabled={!sid || !dirty}><Save size={18} />저장</button>
            <button className="btn g" onClick={() => applyExam(exam)} disabled={!mocks.length}><RotateCcw size={18} />모의고사 값으로</button>
          </div>
        </div>

        <div className="card">
          <h3>수시 6장 조합</h3><p className="mute small" style={{ marginTop: 4 }}>합이 6이 되도록 골라 주세요.</p>
          {KINDS.map((k) => <div className="stepper" key={k}><span className={`chip ${CHIP[k]}`}>{k}</span><div className="c">
            <button aria-label={`${k} 줄이기`} onClick={() => setMix({ ...mix, [k]: Math.max(0, mix[k] - 1) })}>−</button><b>{mix[k]}</b>
            <button aria-label={`${k} 늘리기`} onClick={() => setMix({ ...mix, [k]: Math.min(6, mix[k] + 1) })}>+</button></div></div>)}
          {total !== 6 && <div className="msg warn">지금 {total}장이에요. 6장을 맞춰 주세요.</div>}
          <label className="f">지역</label>
          <div className="seg">{Object.keys(AREA).map((a) => <button key={a} className={area === a ? 'on' : ''} onClick={() => setArea(a)}>{a}</button>)}</div>
          <label className="f">전형</label>
          <div className="pills">{['교과', '종합'].map((t) => <button key={t} className={`pill ${types.has(t) ? 'on' : ''}`} onClick={() => setTypes(toggle(types, t))}>{t}</button>)}</div>
          <label className="f">면접</label>
          <div className="seg">{['피하고 싶음', '괜찮음'].map((v) => <button key={v} className={interview === v ? 'on' : ''} onClick={() => setInterview(v)}>{v}</button>)}</div>
          <label className="f" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={minOnly} onChange={(e) => setMinOnly(e.target.checked)} />수능 최저 미충족 전형은 빼기</label>
          <label className="f" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}><input type="checkbox" checked={general} onChange={(e) => setGeneral(e.target.checked)} />일반 전형만 (농어촌·기회균형·특성화고·지역인재 등 자격 제한 전형 빼기)</label>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h3>희망 계열</h3>
        <div className="major-pick">{tree.map(([L, ms]) => <div key={L}><b>{L}</b><div className="pills">{ms.map((m) => <button key={m} className={`pill ${major.has(m) ? 'on' : ''}`} onClick={() => setMajor(toggle(major, m))}>{m}</button>)}</div></div>)}</div>
        <button className="btn p wide" style={{ marginTop: 18 }} disabled={total !== 6 || busy} onClick={run}>{busy ? <LoaderCircle size={20} className="spin" /> : <Target size={20} />}추천 받기</button>
      </div>

      {result && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3>추천 조합 <span className="mute small" style={{ fontWeight: 500 }}>후보 {result.n.toLocaleString()}개 중, 한 대학은 한 장만</span></h3>
          <div className="slots">{result.picks.map((p, i) => <div key={i} className={`slot ${CHIP[slots[i]]}`} style={{ fontSize: 12.5, lineHeight: 1.35 }}>{p ? <span>{p.r.univ}<br />{p.r.dept}</span> : `${slots[i]} 후보 없음`}</div>)}</div>
          <div className="tbl scroll" style={{ marginTop: 16 }}><table className="stack" id="strat">
            <thead><tr><th>구분</th><th>대학 / 학과</th><th>전형</th><th className="n">배치등급</th><th className="n">경쟁률</th><th>수능 최저</th><th>면접</th></tr></thead>
            <tbody>{result.picks.map((p, i) => p ? <tr key={i}>
              <td><span className={`chip ${CHIP[p.kind]}`}>{p.kind}</span></td>
              <td><b>{p.r.univ}</b><span className="orig">{p.r.dept}</span></td>
              <td>{p.r.type}<span className="orig">{p.r.track}</span></td>
              <td className="n"><b>{f2(Number(p.r.cut70_5))}</b><span className="orig">{p.r.type === '종합' ? '종합은 참고' : JUDGE[KIDX[p.kind]].k}</span></td>
              <td className="n">{p.r.comp_rate != null ? Number(p.r.comp_rate).toFixed(2) : '-'}</td>
              <td>{minChip(p.min)}{p.min.state !== 'none' && p.min.state !== 'unknown' && <span className="orig">{p.min.text}</span>}</td>
              <td>{p.r.interview ?? <span className="mute small">-</span>}</td>
            </tr> : <tr key={i}><td><span className={`chip ${CHIP[slots[i]]}`}>{slots[i]}</span></td><td colSpan={6} className="mute">조건에 맞는 후보가 없어요. 지역이나 계열을 넓혀 보세요.</td></tr>)}</tbody>
          </table></div>
          {KINDS.filter((k) => mix[k] > 0 && result.alts[k].length > mix[k]).map((k) => (
            <details key={k} style={{ marginTop: 12 }}><summary><span className={`chip ${CHIP[k]}`}>{k}</span> 다른 후보 {result.alts[k].length - mix[k]}개 더 보기</summary>
              <ul className="alt-list">{result.alts[k].slice(0, 30).filter((a) => !result.picks.includes(a)).map((a) => <li key={a.r.id}><b>{a.r.univ}</b> {a.r.dept} <span className="mute small">{a.r.type} · {a.r.track} · {f2(Number(a.r.cut70_5))}</span> {minChip(a.min)}</li>)}</ul>
            </details>))}
          <p className="sample" style={{ marginTop: 12 }}>배치등급은 UNIV 2027 배치 기준을 5등급으로 환산한 값이에요. 수능 최저는 모집요강이 들어온 대학만 판정해요. 종합전형은 서류·면접 비중이 커서 등급 판정은 참고용이에요.</p>
        </div>
      )}
    </div>
  );
}

function lastN(list: M[], n: number): M[] {
  const dates = [...new Set(list.map((m) => m.exam_date))].sort().slice(-n);
  return list.filter((m) => dates.includes(m.exam_date));
}
function fmt(x: number | null | undefined) { return x == null ? '-' : Number.isInteger(x) ? String(x) : x.toFixed(1); }
