import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Filter, GraduationCap, Map, Search, SlidersHorizontal, Calculator, User, X, LoaderCircle, ClipboardList } from 'lucide-react';
import { REGIONS } from '../lib/sample';
import { JUDGE, judge, judgePct, to5, f2 } from '../lib/grade';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useGradeSummary } from '../components/GradeView';

type Row = { id: string; univ: string; region: string; type: string; track: string; dept: string; major_l: string; major_m: string;
  quota: number | null; comp_rate: number | null; cut70_5: number | null; cut70_raw: number | null; extra: Record<string, string> | null; source: string;
  csat_min: string | null; method: string | null; interview: string | null; rule_note: string | null; rule_source: string | null; rule_year: number | null;
  jungsi_group: string | null; cut_pct50: number | null; cut_pct70: number | null; ratio: string | null; eng_method: string | null; qualitative: boolean | null; school_record: boolean | null };
type Mock = { exam_date: string; grade_level: number; month: number; subject: string; percentile: number | null; grade: number | null };
type Tri = 'all' | 'yes' | 'no';
type Tree = [string, [string, number][]][];
const ORDER = ['인문사회', '경영경제', '교육', '자연과학', '공학', '의약보건', '예체능', '기타'];
const LIMIT = 1000; // Supabase 기본 최대 행 수

export default function Univ() {
  const [tree, setTree] = useState<Tree>([]);
  const [leaf, setLeaf] = useState<Set<string>>(new Set(['컴퓨터·SW·AI', '전기·전자·반도체']));
  const [open, setOpen] = useState<Set<string>>(new Set(['공학']));
  const [regions, setRegions] = useState(new Set(['서울', '경기', '인천']));
  const [mode, setModeS] = useState<'수시' | '정시'>(() => (localStorage.getItem('gm.mode') === '정시' ? '정시' : '수시'));
  const setMode = (m: '수시' | '정시') => { setModeS(m); localStorage.setItem('gm.mode', m); setHide(new Set()); setMore(null); };
  const jungsi = mode === '정시';
  const [types, setTypes] = useState(new Set(['교과', '종합']));
  const [groups, setGroups] = useState(new Set(['가', '나', '다']));
  const [qual, setQual] = useState<Tri>('all');
  const [rec, setRec] = useState<Tri>('all');
  const [jTotal, setJTotal] = useState<number | null>(null);
  const [hide, setHide] = useState<Set<number>>(new Set());
  const [q, setQ] = useState(''); const [qq, setQq] = useState('');
  const [sort, setSort] = useState('n');
  const [near, setNear] = useState(true);
  const [csat, setCsat] = useState<'all' | 'none' | 'has'>('all');
  const [side, setSide] = useState(false);
  const [more, setMore] = useState<Row | null>(null);
  const [cv, setCv] = useState('2.40');
  const [myS, setMyS] = useState(() => localStorage.getItem('gm.my5') ?? '2.00');
  const [data, setData] = useState<Row[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const { me } = useAuth();
  const summary = useGradeSummary(me?.student_id);
  const [manual, setManual] = useState(false);
  useEffect(() => { if (!manual && summary?.avg_core != null) setMyS(Number(summary.avg_core).toFixed(2)); }, [summary, manual]);
  const fromGrades = !manual && summary?.avg_core != null;
  const my = Math.min(5, Math.max(1, parseFloat(myS) || 3));
  useEffect(() => { localStorage.setItem('gm.my5', myS); }, [myS]);

  // 정시: 모의고사 백분위
  const [mocks, setMocks] = useState<Mock[]>([]);
  const [exam, setExam] = useState('recent3');
  const [pk, setPk] = useState(''); const [pm, setPm] = useState(''); const [pt, setPt] = useState('');
  const [eg, setEg] = useState(''); const [hg, setHg] = useState('');
  useEffect(() => {
    if (!me?.student_id) return;
    supabase.from('mock_exams').select('exam_date, grade_level, month, subject, percentile, grade').eq('student_id', me.student_id).order('exam_date')
      .then(({ data }) => setMocks((data as Mock[]) ?? []));
  }, [me?.student_id]);
  const examDates = useMemo(() => [...new Set(mocks.map((m) => m.exam_date))].sort().reverse(), [mocks]);
  useEffect(() => {
    if (!mocks.length) return;
    const dates = exam === 'recent3' ? examDates.slice(0, 3) : exam === 'latest' ? examDates.slice(0, 1) : [exam];
    const L = mocks.filter((m) => dates.includes(m.exam_date));
    const av = (subj: string[], f: 'percentile' | 'grade') => { const v = L.filter((m) => subj.includes(m.subject) && m[f] != null).map((m) => Number(m[f])); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const s = (x: number | null, d = 1) => (x == null ? '' : x.toFixed(d));
    setPk(s(av(['국어'], 'percentile'))); setPm(s(av(['수학'], 'percentile'))); setPt(s(av(['사회탐구', '과학탐구'], 'percentile')));
    setEg(s(av(['영어'], 'grade'), 0)); setHg(s(av(['한국사'], 'grade'), 0));
  }, [mocks, exam, examDates]);
  const pcts = [pk, pm, pt].map(parseFloat).filter((x) => !isNaN(x));
  const myPct = pcts.length === 3 ? pcts.reduce((a, b) => a + b, 0) / 3 : NaN;
  const examLabel = (d: string) => { const m = mocks.find((x) => x.exam_date === d)!; return `${m.grade_level}학년 ${m.month}월`; };
  useEffect(() => { if (jungsi && jTotal == null) supabase.from('univ_rows').select('id', { count: 'exact', head: true }).eq('type', '정시').then(({ count }) => setJTotal(count ?? 0)); }, [jungsi, jTotal]);
  useEffect(() => { const t = setTimeout(() => setQq(q.trim()), 350); return () => clearTimeout(t); }, [q]);

  useEffect(() => {
    supabase.from('univ_tree').select('*').then(({ data: t }) => {
      const m = new globalThis.Map<string, [string, number][]>();
      (t ?? []).forEach((r: { major_l: string; major_m: string; n: number }) => { if (!m.has(r.major_l)) m.set(r.major_l, []); m.get(r.major_l)!.push([r.major_m, r.n]); });
      setTree(ORDER.filter((k) => m.has(k)).map((k) => [k, m.get(k)!.sort((a, b) => a[0].localeCompare(b[0], 'ko'))]));
    });
  }, []);

  useEffect(() => {
    if (!regions.size || !leaf.size || (jungsi ? !groups.size : !types.size)) { setData([]); return; }
    let alive = true; setBusy(true); setErr('');
    let query = supabase.from('univ_rows').select('id,univ,region,type,track,dept,major_l,major_m,quota,comp_rate,cut70_5,cut70_raw,extra,source,csat_min,method,interview,rule_note,rule_source,rule_year,jungsi_group,cut_pct50,cut_pct70,ratio,eng_method,qualitative,school_record')
      .in('region', [...regions]).in('major_m', [...leaf]).limit(LIMIT);
    if (jungsi) {
      query = query.eq('type', '정시').in('jungsi_group', [...groups]).order('cut_pct70', { ascending: false, nullsFirst: false });
      if (near && !isNaN(myPct)) query = query.gte('cut_pct70', +(myPct - 12).toFixed(1)).lte('cut_pct70', +(myPct + 8).toFixed(1));
      if (qual !== 'all') query = query.eq('qualitative', qual === 'yes');
      if (rec !== 'all') query = query.eq('school_record', rec === 'yes');
    } else {
      query = query.in('type', [...types]).order('cut70_5', { ascending: true, nullsFirst: false });
      if (near) query = query.gte('cut70_5', +(my * 0.7).toFixed(2)).lte('cut70_5', +(my * 1.35).toFixed(2));
      if (csat === 'none') query = query.eq('csat_min', 'X');
      if (csat === 'has') query = query.neq('csat_min', 'X');
    }
    const safe = qq.replace(/[()]/g, '_').replace(/[,*%\\]/g, ' ').trim();
    if (safe) query = query.or(`univ.ilike.*${safe}*,dept.ilike.*${safe}*,track.ilike.*${safe}*`);
    query.then(({ data: d, error }) => { if (!alive) return; setBusy(false); if (error) setErr('대학 자료를 불러오지 못했어요.'); setData((d ?? []) as Row[]); });
    return () => { alive = false; };
  }, [regions, types, leaf, qq, near, my, csat, jungsi, groups, qual, rec, myPct]);

  const toggleSet = <T,>(s: Set<T>, v: T) => { const n = new Set(s); n.has(v) ? n.delete(v) : n.add(v); return n; };
  const setMany = (L: string[], on: boolean) => { const n = new Set(leaf); L.forEach((x) => (on ? n.add(x) : n.delete(x))); setLeaf(n); };

  const rows = useMemo(() => data.map((p) => ({ p, j: jungsi ? (p.cut_pct70 != null && !isNaN(myPct) ? judgePct(myPct, Number(p.cut_pct70)) : null)
      : p.cut70_5 != null && p.type !== '종합' ? judge(my, Number(p.cut70_5)) : null }))
    .filter((r) => r.j == null || !hide.has(r.j))
    .sort((a, b) => sort === 'u' ? a.p.univ.localeCompare(b.p.univ, 'ko') : sort === 'c' ? (a.p.cut70_5 ?? 9) - (b.p.cut70_5 ?? 9)
      : sort === 'r' ? (b.p.comp_rate ?? 0) - (a.p.comp_rate ?? 0)
      : sort === 'n' ? (jungsi ? Math.abs(myPct - (a.p.cut_pct70 ?? -99)) - Math.abs(myPct - (b.p.cut_pct70 ?? -99)) : Math.abs(my - (a.p.cut70_5 ?? 99)) - Math.abs(my - (b.p.cut70_5 ?? 99)))
      : sort === 'c' && jungsi ? (b.p.cut_pct70 ?? -1) - (a.p.cut_pct70 ?? -1)
      : (a.j ?? 9) - (b.j ?? 9) || (a.p.cut70_5 ?? 9) - (b.p.cut70_5 ?? 9)),
  [data, hide, sort, my, jungsi, myPct]);

  const cvN = parseFloat(cv);
  return (
    <div className="wrap">
      <div className="page-h">
        <div><h1 style={{ fontSize: 32 }}>대학·학과 찾기</h1><p className="mute" style={{ marginTop: 6 }}>{jungsi ? '정시는 모의고사 국어·수학·탐구 백분위 평균으로 대학별 70% 컷과 비교해요.' : '9등급 입결은 5등급으로 환산해서 보여 드려요. 빨간 열에는 광문고 선배들의 실제 합격 등급이 채워질 예정이에요.'}</p></div>
        <div className="seg mode-seg" role="tablist" aria-label="수시 정시 전환">{(['수시', '정시'] as const).map((m) => <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m}</button>)}</div>
      </div>
      {jungsi && jTotal === 0 && <div className="gate" style={{ marginBottom: 16 }}><span className="big"><ClipboardList /></span><div><b>정시 입결 자료가 아직 들어오지 않았어요</b><p className="mute small" style={{ marginTop: 4 }}>화면과 검색 조건은 준비돼 있어요. 정시 배치표나 입결 자료가 들어오면 바로 대학이 보여요.</p></div></div>}
      <div className="layout">
        <aside className={`side ${side ? 'open' : ''}`}>
          {jungsi ? (
          <div className="card mygrade">
            <h3><User size={20} />내 모의고사 (정시)</h3>
            {mocks.length > 0 && <select className="in" aria-label="기준 시험" style={{ marginBottom: 10 }} value={exam} onChange={(e) => setExam(e.target.value)}>
              <option value="recent3">최근 3회 평균</option><option value="latest">가장 최근 시험</option>{examDates.map((d) => <option key={d} value={d}>{examLabel(d)}</option>)}</select>}
            <div className="pct-grid">
              {([['국어 백분위', pk, setPk], ['수학 백분위', pm, setPm], ['탐구 백분위', pt, setPt], ['영어 등급', eg, setEg], ['한국사 등급', hg, setHg]] as [string, string, (v: string) => void][]).map(([t, v, f]) =>
                <label key={t}><span>{t}</span><input type="number" min="0" max={t.includes('등급') ? 9 : 100} step="0.1" value={v} onChange={(e) => f(e.target.value)} /></label>)}
            </div>
            <div className="ln" style={{ marginTop: 10 }}><span>국수탐 백분위 평균</span><b style={{ fontSize: 22 }}>{isNaN(myPct) ? '-' : myPct.toFixed(1)}</b></div>
            <p className="small" style={{ opacity: 0.8, marginTop: 6 }}>{mocks.length ? '탐구는 두 과목 평균이에요. 숫자를 바꿔서 미리 볼 수 있어요.' : '모의고사가 올라오면 자동으로 채워져요. 직접 넣어도 돼요.'}</p>
          </div>) : (
          <div className="card mygrade">
            <h3><User size={20} />내 내신 (5등급제)</h3>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
              <input className="num numin" aria-label="내 5등급 평균" type="number" step="0.01" min="1" max="5" value={myS} onChange={(e) => { setManual(true); setMyS(e.target.value); }} />
              <span style={{ opacity: 0.8, paddingBottom: 4 }}>평균 등급</span></div>
            <div className="ln"><span>기준</span><b>{fromGrades ? `내 성적 국영수사과 (${summary?.terms}개 학기)` : '직접 입력'}</b></div>
            {summary?.avg_all != null && <div className="ln"><span>전 과목</span><b>{f2(Number(summary.avg_all))}</b></div>}
            {manual && summary?.avg_core != null
              ? <button className="pill" style={{ marginTop: 8 }} onClick={() => setManual(false)}>내 성적으로 되돌리기</button>
              : <p className="small" style={{ opacity: 0.8, marginTop: 6 }}>{summary?.avg_core != null ? '숫자를 바꿔서 다른 등급으로도 미리 볼 수 있어요.' : '성적이 올라오면 내 성적으로 자동으로 채워져요.'}</p>}
          </div>)}
          <div className="card"><h3><GraduationCap size={20} />계열·학과</h3>
            {!tree.length && <p className="mute small">계열 목록을 불러오는 중이에요.</p>}
            <div className="tree"><ul>{tree.map(([L, ms]) => {
              const names = ms.map((m) => m[0]), n = names.filter((x) => leaf.has(x)).length;
              return <li key={L} className={open.has(L) ? '' : 'closed'}>
                <div><button className="tg" aria-label="펼치기" onClick={() => setOpen(toggleSet(open, L))}><ChevronDown size={16} /></button>
                  <label><input type="checkbox" checked={n === names.length} ref={(el) => { if (el) el.indeterminate = n > 0 && n < names.length; }} onChange={(e) => setMany(names, e.target.checked)} />{L}</label>{n > 0 && <span className="chip n">{n}</span>}</div>
                <ul>{ms.map(([m, cnt]) => <li key={m}><div><span className="sp" /><label><input type="checkbox" checked={leaf.has(m)} onChange={() => setLeaf(toggleSet(leaf, m))} />{m}</label><span className="mute small" style={{ marginLeft: 'auto' }}>{cnt.toLocaleString()}</span></div></li>)}</ul>
              </li>;
            })}</ul></div>
          </div>
          <div className="card"><h3><Map size={20} />지역</h3>
            <div className="pills" style={{ marginBottom: 10 }}>
              <button className="pill" onClick={() => setRegions(new Set(['서울', '경기', '인천']))}>수도권</button>
              <button className="pill" onClick={() => setRegions(new Set(REGIONS.map((r) => r[0])))}>전체</button>
              <button className="pill" onClick={() => setRegions(new Set())}>해제</button>
            </div>
            <div className="tilemap">{Array.from({ length: 20 }, (_, i) => {
              const r = REGIONS.find((x) => x[1] + x[2] * 4 === i);
              return r ? <button key={i} className={regions.has(r[0]) ? 'on' : ''} aria-pressed={regions.has(r[0])} onClick={() => setRegions(toggleSet(regions, r[0]))}>{r[0]}</button> : <button key={i} className="gap" tabIndex={-1} aria-hidden="true" />;
            })}</div>
          </div>
          {jungsi ? (
          <div className="card"><h3><SlidersHorizontal size={20} />정시 조건</h3>
            <label className="f" style={{ marginTop: 0 }}>모집군</label>
            <div className="pills">{['가', '나', '다'].map((g) => <button key={g} className={`pill ${groups.has(g) ? 'on' : ''}`} onClick={() => setGroups(toggleSet(groups, g))}>{g}군</button>)}</div>
            <label className="f" style={{ marginTop: 14 }}>정성평가 (면접·서류)</label>
            <div className="seg">{([['all', '전체'], ['yes', '반영'], ['no', '미반영']] as [Tri, string][]).map(([k, t]) => <button key={k} className={qual === k ? 'on' : ''} onClick={() => setQual(k)}>{t}</button>)}</div>
            <label className="f" style={{ marginTop: 14 }}>내신(학생부 교과) 반영</label>
            <div className="seg">{([['all', '전체'], ['yes', '반영'], ['no', '미반영']] as [Tri, string][]).map(([k, t]) => <button key={k} className={rec === k ? 'on' : ''} onClick={() => setRec(k)}>{t}</button>)}</div>
            <label className="f" style={{ marginTop: 14 }}>보기 범위</label>
            <div className="seg"><button className={near ? 'on' : ''} onClick={() => setNear(true)}>내 백분위 근처</button><button className={!near ? 'on' : ''} onClick={() => setNear(false)}>전체</button></div>
            <p className="hint">근처는 70% 컷 백분위가 내 평균보다 12점 낮은 곳부터 8점 높은 곳까지예요. 정시 판정 경계는 임시값이라 입결 자료가 들어오면 다시 맞춰요.</p>
          </div>) : (
          <div className="card"><h3><SlidersHorizontal size={20} />전형·조건</h3>
            <div className="pills">{['교과', '종합', '특수'].map((t) => <button key={t} className={`pill ${types.has(t) ? 'on' : ''}`} onClick={() => setTypes(toggleSet(types, t))}>{t}</button>)}</div>
            <label className="f" style={{ marginTop: 14 }}>보기 범위</label>
            <div className="seg"><button className={near ? 'on' : ''} onClick={() => setNear(true)}>내 등급 근처</button><button className={!near ? 'on' : ''} onClick={() => setNear(false)}>전체</button></div>
            <p className="hint">근처는 배치등급이 내 등급의 70~135% 사이인 곳만 보여 줘요. 종합전형은 등급만으로 판정하지 않고 '종합참고'로 표시해요.</p>
            <label className="f" style={{ marginTop: 14 }}>수능 최저</label>
            <div className="seg"><button className={csat === 'all' ? 'on' : ''} onClick={() => setCsat('all')}>전체</button><button className={csat === 'none' ? 'on' : ''} onClick={() => setCsat('none')}>최저 없음</button><button className={csat === 'has' ? 'on' : ''} onClick={() => setCsat('has')}>최저 있음</button></div>
            <p className="hint">모집요강이 반영된 대학만 걸러져요. 아직 요강이 안 들어온 대학은 '요강 대기'로 보여요. 특수는 사관학교예요.</p>
          </div>)}
          {!jungsi && <div className="card"><h3><Calculator size={20} />9등급 → 5등급 환산기</h3>
            <div className="conv">
              <div><label className="f" htmlFor="cv9" style={{ marginTop: 0 }}>9등급</label><input className="in" id="cv9" type="number" step="0.01" min="1" max="9" value={cv} onChange={(e) => setCv(e.target.value)} /></div>
              <div className="eq">=</div>
              <div><label className="f" style={{ marginTop: 0 }}>5등급 환산</label><output>{isNaN(cvN) ? '-' : f2(to5(cvN))}</output></div>
            </div>
            <p className="hint">내신 등급 변환표(9등급 평균 열) 기준이에요. 9등급 4.86보다 아래는 표 추세로 이어 붙인 추정값이에요. 대학별 자체 환산식과 다를 수 있어요.</p>
          </div>}
        </aside>
        <div>
          <div className="res-top">
            <div className="sbox"><Search size={20} /><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="대학, 학과, 전형 검색" /></div>
            <button className="btn g fbtn" onClick={() => setSide(!side)}><Filter size={20} />필터</button>
            <select className="in" style={{ width: 'auto', flex: '0 0 auto' }} value={sort} onChange={(e) => setSort(e.target.value)}><option value="n">가까운 순</option><option value="j">판정순</option><option value="c">배치등급순</option><option value="r">경쟁률순</option><option value="u">대학명순</option></select>
          </div>
          <div className="res-top" style={{ justifyContent: 'space-between' }}>
            <div className="legend">{JUDGE.map((j, i) => <button key={j.k} className={hide.has(i) ? '' : 'on'} onClick={() => setHide(toggleSet(hide, i))} title={`${j.k} 보기 전환`}><span className={`chip j-${i}`}>{j.k}</span></button>)}</div>
            <span className="mute small">{busy ? <><LoaderCircle size={14} className="spin" /> 불러오는 중</> : `${rows.length.toLocaleString()}건${data.length >= LIMIT ? ` (상위 ${LIMIT}건까지 표시, 조건을 좁혀 보세요)` : ''}`}</span>
          </div>
          {err && <p className="mute">{err}</p>}
          <div className="tbl scroll"><table className="stack" id="res">
            {jungsi ? <>
            <thead><tr><th>판정</th><th>대학 / 학과</th><th>군 · 전형</th><th>지역</th><th className="n">모집</th><th className="n">경쟁률</th><th className="n">70% 컷<br />백분위</th><th>반영 비율</th><th>정성 · 내신</th><th className="act"></th></tr></thead>
            <tbody>{rows.length ? rows.map(({ p, j }) => (
              <tr key={p.id}>
                <td>{j != null ? <span className={`chip j-${j}`}>{JUDGE[j].k}</span> : <span className="chip g">참고</span>}</td>
                <td><span className="u">{p.univ}</span><span className="orig">{p.dept}</span></td>
                <td>{p.jungsi_group ? `${p.jungsi_group}군` : '-'}<span className="orig">{p.track}</span></td>
                <td>{p.region}</td><td className="n">{p.quota ?? '-'}</td><td className="n">{p.comp_rate != null ? Number(p.comp_rate).toFixed(2) : '-'}</td>
                <td className="n">{p.cut_pct70 != null ? <><span className="v">{Number(p.cut_pct70).toFixed(1)}</span>{p.cut_pct50 != null && <span className="orig">50% {Number(p.cut_pct50).toFixed(1)}</span>}</> : '-'}</td>
                <td className="small">{p.ratio ?? '-'}</td>
                <td>{p.qualitative && <span className="chip w">정성</span>} {p.school_record && <span className="chip n">내신</span>}{!p.qualitative && !p.school_record && <span className="mute small">수능만</span>}</td>
                <td className="act"><button className="more" onClick={() => setMore(p)}>더보기<ChevronRight size={14} /></button></td>
              </tr>)) : <tr><td colSpan={10} style={{ textAlign: 'center', padding: 40 }} className="mute">{busy ? '불러오는 중이에요.' : jTotal === 0 ? '정시 입결 자료가 들어오면 여기에 보여요.' : '조건에 맞는 대학이 없어요. 지역이나 계열을 넓혀 보세요.'}</td></tr>}</tbody>
            </> : <>
            <thead><tr><th>판정</th><th>대학 / 학과</th><th>전형</th><th>지역</th><th className="n">모집</th><th className="n">경쟁률</th><th className="n">배치등급</th><th>수능<br />최저</th><th className="n gm">광문고<br />합격</th><th className="act"></th></tr></thead>
            <tbody>{rows.length ? rows.map(({ p, j }) => (
              <tr key={p.id}>
                <td>{j != null ? <span className={`chip j-${j}`}>{JUDGE[j].k}</span> : <span className="chip g" title="종합전형은 서류·면접 비중이 커서 등급만으로 판정하지 않아요">{p.type === '종합' ? '종합참고' : '참고'}</span>}</td>
                <td><span className="u">{p.univ}</span><span className="orig">{p.dept}</span></td>
                <td>{p.type}<span className="orig">{p.track}</span></td>
                <td>{p.region}</td><td className="n">{p.quota ?? p.extra?.['모집인원(원문)'] ?? '-'}</td><td className="n">{p.comp_rate != null ? Number(p.comp_rate).toFixed(2) : '-'}</td>
                <td className="n">{p.cut70_5 != null ? <><span className="v">{f2(Number(p.cut70_5))}</span><span className="orig">9등급 {f2(Number(p.cut70_raw))}</span></> : '-'}</td>
                <td><Csat v={p.csat_min} /></td>
                <td className="n gm"><span className="mute" style={{ fontWeight: 400 }}>대기</span></td>
                <td className="act"><button className="more" onClick={() => setMore(p)}>더보기<ChevronRight size={14} /></button></td>
              </tr>)) : <tr><td colSpan={10} style={{ textAlign: 'center', padding: 40 }} className="mute">{busy ? '불러오는 중이에요.' : '조건에 맞는 대학이 없어요. 지역이나 계열을 넓혀 보세요.'}</td></tr>}</tbody>
            </>}
          </table></div>
          <p className="sample" style={{ marginTop: 10 }}>{jungsi ? '정시 컷은 국어·수학·탐구 백분위 평균 기준이에요. 대학마다 반영 비율과 영어 반영 방식이 달라서 실제 환산점수와 차이가 날 수 있어요. 원서 결정은 담임 상담을 거쳐 주세요.' : <>배치등급은 교사용 대입 프로그램의 2027학년도 배치 기준(9등급)을 등급 변환표로 5등급 환산한 값이에요. 원서 결정은 담임 상담을 거쳐 주세요.</>}</p>
        </div>
      </div>
      <div className={`drawer ${more ? 'on' : ''}`} role="dialog" aria-label="전형 상세">
        {more && (<>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="chip n">{more.type} · {more.track}</span><button className="icon-btn" aria-label="닫기" onClick={() => setMore(null)}><X /></button></div>
          <h2 style={{ marginTop: 14 }}>{more.univ} {more.dept}</h2>
          <dl className="dl">
            <dt>계열</dt><dd>{more.major_l} · {more.major_m}</dd>
            <dt>지역</dt><dd>{more.region}</dd>
            <dt>모집 인원</dt><dd>{more.quota ?? '-'}</dd>
            <dt>경쟁률 2026</dt><dd>{more.comp_rate ?? '-'}</dd>
            {more.type === '정시' ? <>
              <dt>모집군</dt><dd>{more.jungsi_group ? `${more.jungsi_group}군` : '-'}</dd>
              <dt>70% 컷</dt><dd>{more.cut_pct70 != null ? `백분위 평균 ${Number(more.cut_pct70).toFixed(1)}` : '-'}{more.cut_pct50 != null ? ` (50% ${Number(more.cut_pct50).toFixed(1)})` : ''}</dd>
              <dt>반영 비율</dt><dd>{more.ratio ?? '-'}</dd>
              <dt>영어 반영</dt><dd>{more.eng_method ?? '-'}</dd>
              <dt>정성평가</dt><dd>{more.qualitative ? '반영' : '미반영'}</dd>
              <dt>내신 반영</dt><dd>{more.school_record ? '반영' : '미반영'}</dd>
            </> : <><dt>수능 최저</dt><dd>{more.csat_min == null ? '모집요강 반영 전이에요' : more.csat_min === 'X' ? '없음' : more.csat_min}</dd></>}
            {more.method && <><dt>전형 방법</dt><dd>{more.method}</dd></>}
            {more.interview && <><dt>면접</dt><dd>{more.interview}</dd></>}
            {more.rule_note && <><dt>참고</dt><dd>{more.rule_note}</dd></>}
            {more.type !== '정시' && <><dt>배치등급</dt><dd>{more.cut70_5 != null ? `5등급 ${f2(Number(more.cut70_5))} (9등급 ${f2(Number(more.cut70_raw))})` : '-'}</dd></>}
            {Object.entries(more.extra ?? {}).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{String(v)}</dd></Fragment>)}
          </dl>
          <p className="sample" style={{ marginTop: 18 }}>입결 출처: {more.source}{more.rule_source ? ` / 전형 규칙: ${more.rule_year}학년도 ${more.rule_source}` : ''}</p>
        </>)}
      </div>
    </div>
  );
}

function Csat({ v }: { v: string | null }) {
  if (v == null) return <span className="mute small">요강 대기</span>;
  if (v === 'X') return <span className="chip g">X</span>;
  return <span className="chip csat" title={v}>{v}</span>;
}
