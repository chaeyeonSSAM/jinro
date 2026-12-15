import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Filter, GraduationCap, Map, Search, SlidersHorizontal, Calculator, User, X } from 'lucide-react';
import { TREE, REGIONS, PROGS, MY_SAMPLE, Prog } from '../lib/sample';
import { JUDGE, judge, to5, f2 } from '../lib/grade';

const leafs = (a: (typeof TREE)[number]) => a[1].flatMap((m) => m[1]);
const DEFAULT_LEAF = [...leafs(TREE[1]), ...leafs(TREE[2]), ...leafs(TREE[3]), ...leafs(TREE[4])];

export default function Univ() {
  const [leaf, setLeaf] = useState(new Set(DEFAULT_LEAF));
  const [open, setOpen] = useState<Set<string>>(new Set(['공학']));
  const [regions, setRegions] = useState(new Set(['서울', '경기', '인천', '대전', '충남']));
  const [types, setTypes] = useState(new Set(['교과', '종합', '논술']));
  const [min, setMin] = useState<'all' | 'no' | 'yes'>('all');
  const [hide, setHide] = useState<Set<number>>(new Set());
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('j');
  const [side, setSide] = useState(false);
  const [more, setMore] = useState<Prog | null>(null);
  const [cv, setCv] = useState('2.40');
  const my = MY_SAMPLE.g5;

  const toggleSet = <T,>(s: Set<T>, v: T) => { const n = new Set(s); n.has(v) ? n.delete(v) : n.add(v); return n; };
  const setMany = (L: string[], on: boolean) => { const n = new Set(leaf); L.forEach((x) => (on ? n.add(x) : n.delete(x))); setLeaf(n); };

  const rows = useMemo(() => PROGS.map((p) => {
    const c70 = p.c70 != null ? to5(p.c70) : null;
    return { p, c50: p.c50 != null ? to5(p.c50) : null, c70, gm: p.gm != null ? to5(p.gm) : null, j: c70 != null ? judge(my - c70) : null };
  }).filter((r) => regions.has(r.p.region) && types.has(r.p.type) && leaf.has(r.p.dept))
    .filter((r) => min === 'all' || (min === 'no') === (r.p.min === 'X'))
    .filter((r) => !q || [r.p.univ, r.p.dept, r.p.track, r.p.type].join(' ').includes(q))
    .filter((r) => r.j == null || !hide.has(r.j))
    .sort((a, b) => sort === 'u' ? a.p.univ.localeCompare(b.p.univ, 'ko') : sort === 'c' ? (a.c70 ?? 9) - (b.c70 ?? 9) : (a.j ?? 9) - (b.j ?? 9) || (a.c70 ?? 9) - (b.c70 ?? 9)),
  [leaf, regions, types, min, q, hide, sort, my]);

  const cvN = parseFloat(cv);
  return (
    <div className="wrap">
      <div className="page-h">
        <div><h1 style={{ fontSize: 32 }}>대학·학과 찾기</h1><p className="mute" style={{ marginTop: 6 }}>9등급 입결은 5등급으로 환산해서 보여 드려요. 빨간 열이 광문고 실제 합격 등급이에요.</p></div>
      </div>
      <div className="layout">
        <aside className={`side ${side ? 'open' : ''}`}>
          <div className="card mygrade">
            <h3><User size={20} />내 내신 (5등급제)</h3>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}><span className="num">{f2(my)}</span><span style={{ opacity: 0.8, paddingBottom: 4 }}>국영수사과</span></div>
            <div className="ln"><span>전 과목</span><b>{f2(MY_SAMPLE.all5)}</b></div>
            <div className="ln"><span>기준</span><b>예시 성적</b></div>
          </div>
          <div className="card"><h3><GraduationCap size={20} />계열·학과</h3>
            <div className="tree"><ul>{TREE.map((a) => {
              const L = leafs(a), n = L.filter((x) => leaf.has(x)).length;
              return <li key={a[0]} className={open.has(a[0]) ? '' : 'closed'}>
                <div><button className="tg" aria-label="펼치기" onClick={() => setOpen(toggleSet(open, a[0]))}><ChevronDown size={16} /></button>
                  <label><input type="checkbox" checked={n === L.length} ref={(el) => { if (el) el.indeterminate = n > 0 && n < L.length; }} onChange={(e) => setMany(L, e.target.checked)} />{a[0]}</label>{n > 0 && <span className="chip n">{n}</span>}</div>
                <ul>{a[1].map((m) => {
                  const k = a[0] + m[0], n2 = m[1].filter((x) => leaf.has(x)).length;
                  return <li key={k} className={open.has(k) ? '' : 'closed'}>
                    <div><button className="tg" aria-label="펼치기" onClick={() => setOpen(toggleSet(open, k))}><ChevronDown size={16} /></button>
                      <label><input type="checkbox" checked={n2 === m[1].length} ref={(el) => { if (el) el.indeterminate = n2 > 0 && n2 < m[1].length; }} onChange={(e) => setMany(m[1], e.target.checked)} />{m[0]}</label></div>
                    <ul>{m[1].map((s) => <li key={s}><div><span className="sp" /><label><input type="checkbox" checked={leaf.has(s)} onChange={() => setLeaf(toggleSet(leaf, s))} />{s}</label></div></li>)}</ul>
                  </li>;
                })}</ul>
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
            <div className="pills">{['교과', '종합', '논술', '실기'].map((t) => <button key={t} className={`pill ${types.has(t) ? 'on' : ''}`} onClick={() => setTypes(toggleSet(types, t))}>{t}</button>)}</div>
            <label className="f" style={{ marginTop: 14 }}>수능 최저</label>
            <div className="seg">{([['all', '전체'], ['no', '없음'], ['yes', '있음']] as const).map(([k, t]) => <button key={k} className={min === k ? 'on' : ''} onClick={() => setMin(k)}>{t}</button>)}</div>
          </div>
          <div className="card"><h3><Calculator size={20} />9등급 → 5등급 환산기</h3>
            <div className="conv">
              <div><label className="f" htmlFor="cv9" style={{ marginTop: 0 }}>9등급</label><input className="in" id="cv9" type="number" step="0.01" min="1" max="9" value={cv} onChange={(e) => setCv(e.target.value)} /></div>
              <div className="eq">=</div>
              <div><label className="f" style={{ marginTop: 0 }}>5등급 환산</label><output>{isNaN(cvN) ? '-' : f2(to5(cvN))}</output></div>
            </div>
            <p className="hint">누적 비율 중앙값 보간에 의한 단순 환산이에요. 대학별 자체 환산식과 다를 수 있어요.</p>
          </div>
        </aside>
        <div>
          <div className="res-top">
            <div className="sbox"><Search size={20} /><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="대학, 학과, 전형 검색" /></div>
            <button className="btn g fbtn" onClick={() => setSide(!side)}><Filter size={20} />필터</button>
            <select className="in" style={{ width: 'auto', flex: '0 0 auto' }} value={sort} onChange={(e) => setSort(e.target.value)}><option value="j">판정순</option><option value="c">70%컷순</option><option value="u">대학명순</option></select>
          </div>
          <div className="res-top" style={{ justifyContent: 'space-between' }}>
            <div className="legend">{JUDGE.map((j, i) => <button key={j.k} className={hide.has(i) ? '' : 'on'} onClick={() => setHide(toggleSet(hide, i))} title={`${j.k} 보기 전환`}><span className={`chip j-${i}`}>{j.k}</span></button>)}</div>
            <span className="mute small">{rows.length}건</span>
          </div>
          <div className="tbl scroll"><table className="stack" id="res">
            <thead><tr><th>판정</th><th>대학 / 학과</th><th>전형</th><th>지역</th><th className="n">모집</th><th className="n">경쟁률</th><th className="n">50%컷</th><th className="n">70%컷</th><th className="n gm">광문고 합격</th><th>수능최저</th><th></th></tr></thead>
            <tbody>{rows.length ? rows.map(({ p, c50, c70, gm, j }) => (
              <tr key={p.univ + p.dept + p.track}>
                <td>{j != null ? <span className={`chip j-${j}`}>{JUDGE[j].k}</span> : <span className="chip g">참고</span>}</td>
                <td><span className="u">{p.univ}</span><span className="orig">{p.dept}</span></td>
                <td>{p.type}<span className="orig">{p.track}</span></td>
                <td>{p.region}</td><td className="n">{p.quota}</td><td className="n">{p.rate.toFixed(1)}</td>
                <td className="n">{c50 != null ? <><span className="v">{f2(c50)}</span><span className="orig">9등급 {f2(p.c50!)}</span></> : '-'}</td>
                <td className="n">{c70 != null ? <><span className="v">{f2(c70)}</span><span className="orig">9등급 {f2(p.c70!)}</span></> : '-'}</td>
                <td className="n gm">{gm != null ? <>{f2(gm)}<span className="orig">9등급 {f2(p.gm!)}</span></> : <span className="mute" style={{ fontWeight: 400 }}>사례 없음</span>}</td>
                <td>{p.min === 'X' ? <span className="chip g">X</span> : <span className="chip w">{p.min}</span>}</td>
                <td><button className="more" onClick={() => setMore(p)}>더보기<ChevronRight size={14} /></button></td>
              </tr>)) : <tr><td colSpan={11} style={{ textAlign: 'center', padding: 40 }} className="mute">조건에 맞는 대학이 없어요. 지역이나 계열을 넓혀 보세요.</td></tr>}</tbody>
          </table></div>
          <p className="sample" style={{ marginTop: 10 }}>대학명과 수치는 화면 확인용 가상 예시예요. 3단계에서 관리자가 올린 데이터로 바뀌어요.</p>
        </div>
      </div>
      <div className={`drawer ${more ? 'on' : ''}`} role="dialog" aria-label="전형 상세">
        {more && (<>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="chip n">{more.type} · {more.track}</span><button className="icon-btn" aria-label="닫기" onClick={() => setMore(null)}><X /></button></div>
          <h2 style={{ marginTop: 14 }}>{more.univ} {more.dept}</h2>
          <dl className="dl"><dt>수능 최저</dt><dd>{more.min === 'X' ? '없음' : more.min}</dd><dt>면접</dt><dd>{more.type === '종합' ? '서류 기반 면접 (예시)' : '없음'}</dd><dt>원자료</dt><dd>9등급제 입결 (예시)</dd></dl>
          <p className="sample" style={{ marginTop: 18 }}>세부 항목은 관리자가 올린 전형 파일의 열 이름 그대로 자동으로 표시돼요.</p>
        </>)}
      </div>
    </div>
  );
}
