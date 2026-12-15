import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Filter, GraduationCap, Map, Search, SlidersHorizontal, Calculator, User, X, LoaderCircle } from 'lucide-react';
import { REGIONS } from '../lib/sample';
import { JUDGE, judge, to5, f2 } from '../lib/grade';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useGradeSummary } from '../components/GradeView';

type Row = { id: string; univ: string; region: string; type: string; track: string; dept: string; major_l: string; major_m: string;
  quota: number | null; comp_rate: number | null; cut70_5: number | null; cut70_raw: number | null; extra: Record<string, string> | null; source: string;
  csat_min: string | null; method: string | null; interview: string | null; rule_note: string | null; rule_source: string | null; rule_year: number | null };
type Tree = [string, [string, number][]][];
const ORDER = ['인문사회', '경영경제', '교육', '자연과학', '공학', '의약보건', '예체능', '기타'];
const LIMIT = 1000; // Supabase 기본 최대 행 수

export default function Univ() {
  const [tree, setTree] = useState<Tree>([]);
  const [leaf, setLeaf] = useState<Set<string>>(new Set(['컴퓨터·SW·AI', '전기·전자·반도체']));
  const [open, setOpen] = useState<Set<string>>(new Set(['공학']));
  const [regions, setRegions] = useState(new Set(['서울', '경기', '인천']));
  const [types, setTypes] = useState(new Set(['교과', '종합']));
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
  useEffect(() => { const t = setTimeout(() => setQq(q.trim()), 350); return () => clearTimeout(t); }, [q]);

  useEffect(() => {
    supabase.from('univ_tree').select('*').then(({ data: t }) => {
      const m = new globalThis.Map<string, [string, number][]>();
      (t ?? []).forEach((r: { major_l: string; major_m: string; n: number }) => { if (!m.has(r.major_l)) m.set(r.major_l, []); m.get(r.major_l)!.push([r.major_m, r.n]); });
      setTree(ORDER.filter((k) => m.has(k)).map((k) => [k, m.get(k)!.sort((a, b) => a[0].localeCompare(b[0], 'ko'))]));
    });
  }, []);

  useEffect(() => {
    if (!regions.size || !types.size || !leaf.size) { setData([]); return; }
    let alive = true; setBusy(true); setErr('');
    let query = supabase.from('univ_rows').select('id,univ,region,type,track,dept,major_l,major_m,quota,comp_rate,cut70_5,cut70_raw,extra,source,csat_min,method,interview,rule_note,rule_source,rule_year')
      .in('region', [...regions]).in('type', [...types]).in('major_m', [...leaf]).order('cut70_5', { ascending: true, nullsFirst: false }).limit(LIMIT);
    if (near) query = query.gte('cut70_5', +(my * 0.7).toFixed(2)).lte('cut70_5', +(my * 1.35).toFixed(2));
    if (csat === 'none') query = query.eq('csat_min', 'X');
    if (csat === 'has') query = query.neq('csat_min', 'X');
    const safe = qq.replace(/[()]/g, '_').replace(/[,*%\\]/g, ' ').trim();
    if (safe) query = query.or(`univ.ilike.*${safe}*,dept.ilike.*${safe}*,track.ilike.*${safe}*`);
    query.then(({ data: d, error }) => { if (!alive) return; setBusy(false); if (error) setErr('대학 자료를 불러오지 못했어요.'); setData((d ?? []) as Row[]); });
    return () => { alive = false; };
  }, [regions, types, leaf, qq, near, my, csat]);

  const toggleSet = <T,>(s: Set<T>, v: T) => { const n = new Set(s); n.has(v) ? n.delete(v) : n.add(v); return n; };
  const setMany = (L: string[], on: boolean) => { const n = new Set(leaf); L.forEach((x) => (on ? n.add(x) : n.delete(x))); setLeaf(n); };

  const rows = useMemo(() => data.map((p) => ({ p, j: p.cut70_5 != null && p.type !== '종합' ? judge(my, Number(p.cut70_5)) : null }))
    .filter((r) => r.j == null || !hide.has(r.j))
    .sort((a, b) => sort === 'u' ? a.p.univ.localeCompare(b.p.univ, 'ko') : sort === 'c' ? (a.p.cut70_5 ?? 9) - (b.p.cut70_5 ?? 9)
      : sort === 'r' ? (b.p.comp_rate ?? 0) - (a.p.comp_rate ?? 0)
      : sort === 'n' ? Math.abs(my - (a.p.cut70_5 ?? 99)) - Math.abs(my - (b.p.cut70_5 ?? 99))
      : (a.j ?? 9) - (b.j ?? 9) || (a.p.cut70_5 ?? 9) - (b.p.cut70_5 ?? 9)),
  [data, hide, sort, my]);

  const cvN = parseFloat(cv);
  return (
    <div className="wrap">
      <div className="page-h">
        <div><h1 style={{ fontSize: 32 }}>대학·학과 찾기</h1><p className="mute" style={{ marginTop: 6 }}>9등급 입결은 5등급으로 환산해서 보여 드려요. 빨간 열에는 광문고 선배들의 실제 합격 등급이 채워질 예정이에요.</p></div>
      </div>
      <div className="layout">
        <aside className={`side ${side ? 'open' : ''}`}>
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
          </div>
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
          <div className="card"><h3><SlidersHorizontal size={20} />전형·조건</h3>
            <div className="pills">{['교과', '종합', '수능'].map((t) => <button key={t} className={`pill ${types.has(t) ? 'on' : ''}`} onClick={() => setTypes(toggleSet(types, t))}>{t}</button>)}</div>
            <label className="f" style={{ marginTop: 14 }}>보기 범위</label>
            <div className="seg"><button className={near ? 'on' : ''} onClick={() => setNear(true)}>내 등급 근처</button><button className={!near ? 'on' : ''} onClick={() => setNear(false)}>전체</button></div>
            <p className="hint">근처는 배치등급이 내 등급의 70~135% 사이인 곳만 보여 줘요. 종합전형은 등급만으로 판정하지 않고 '종합참고'로 표시해요.</p>
            <label className="f" style={{ marginTop: 14 }}>수능 최저</label>
            <div className="seg"><button className={csat === 'all' ? 'on' : ''} onClick={() => setCsat('all')}>전체</button><button className={csat === 'none' ? 'on' : ''} onClick={() => setCsat('none')}>최저 없음</button><button className={csat === 'has' ? 'on' : ''} onClick={() => setCsat('has')}>최저 있음</button></div>
            <p className="hint">모집요강이 반영된 대학만 걸러져요. 아직 요강이 안 들어온 대학은 '요강 대기'로 보여요.</p>
          </div>
          <div className="card"><h3><Calculator size={20} />9등급 → 5등급 환산기</h3>
            <div className="conv">
              <div><label className="f" htmlFor="cv9" style={{ marginTop: 0 }}>9등급</label><input className="in" id="cv9" type="number" step="0.01" min="1" max="9" value={cv} onChange={(e) => setCv(e.target.value)} /></div>
              <div className="eq">=</div>
              <div><label className="f" style={{ marginTop: 0 }}>5등급 환산</label><output>{isNaN(cvN) ? '-' : f2(to5(cvN))}</output></div>
            </div>
            <p className="hint">내신 등급 변환표(9등급 평균 열) 기준이에요. 9등급 4.86보다 아래는 표 추세로 이어 붙인 추정값이에요. 대학별 자체 환산식과 다를 수 있어요.</p>
          </div>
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
            <thead><tr><th>판정</th><th>대학 / 학과</th><th>전형</th><th>지역</th><th className="n">모집</th><th className="n">경쟁률</th><th className="n">배치등급</th><th>수능최저</th><th className="n gm">광문고 합격</th><th>반영교과</th><th></th></tr></thead>
            <tbody>{rows.length ? rows.map(({ p, j }) => (
              <tr key={p.id}>
                <td>{j != null ? <span className={`chip j-${j}`}>{JUDGE[j].k}</span> : <span className="chip g" title="종합전형은 서류·면접 비중이 커서 등급만으로 판정하지 않아요">{p.type === '종합' ? '종합참고' : '참고'}</span>}</td>
                <td><span className="u">{p.univ}</span><span className="orig">{p.dept}</span></td>
                <td>{p.type}<span className="orig">{p.track}</span></td>
                <td>{p.region}</td><td className="n">{p.quota ?? p.extra?.['모집인원(원문)'] ?? '-'}</td><td className="n">{p.comp_rate != null ? Number(p.comp_rate).toFixed(2) : '-'}</td>
                <td className="n">{p.cut70_5 != null ? <><span className="v">{f2(Number(p.cut70_5))}</span><span className="orig">9등급 {f2(Number(p.cut70_raw))}</span></> : '-'}</td>
                <td><Csat v={p.csat_min} /></td>
                <td className="n gm"><span className="mute" style={{ fontWeight: 400 }}>자료 대기</span></td>
                <td>{p.extra?.['반영교과'] ?? '-'}</td>
                <td><button className="more" onClick={() => setMore(p)}>더보기<ChevronRight size={14} /></button></td>
              </tr>)) : <tr><td colSpan={11} style={{ textAlign: 'center', padding: 40 }} className="mute">{busy ? '불러오는 중이에요.' : '조건에 맞는 대학이 없어요. 지역이나 계열을 넓혀 보세요.'}</td></tr>}</tbody>
          </table></div>
          <p className="sample" style={{ marginTop: 10 }}>배치등급은 교사용 대입 프로그램의 2027학년도 배치 기준(9등급)을 등급 변환표로 5등급 환산한 값이에요. 원서 결정은 담임 상담을 거쳐 주세요.</p>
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
            <dt>수능 최저</dt><dd>{more.csat_min == null ? '모집요강 반영 전이에요' : more.csat_min === 'X' ? '없음' : more.csat_min}</dd>
            {more.method && <><dt>전형 방법</dt><dd>{more.method}</dd></>}
            {more.interview && <><dt>면접</dt><dd>{more.interview}</dd></>}
            {more.rule_note && <><dt>참고</dt><dd>{more.rule_note}</dd></>}
            <dt>배치등급</dt><dd>{more.cut70_5 != null ? `5등급 ${f2(Number(more.cut70_5))} (9등급 ${f2(Number(more.cut70_raw))})` : '-'}</dd>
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
