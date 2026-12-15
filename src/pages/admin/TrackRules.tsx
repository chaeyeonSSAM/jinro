import { useEffect, useMemo, useState } from 'react';
import { CircleAlert, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Msg, useUi } from '../../lib/ui';

type Rule = { id?: string; school_year: number; univ_name: string; track_name: string; dept_regex: string | null; csat_min: string;
  method: string | null; interview: string | null; interview_type: string | null; note: string | null; source: string | null; updated_at?: string };
const empty = (): Rule => ({ school_year: 2027, univ_name: '', track_name: '', dept_regex: null, csat_min: 'X', method: null, interview: null, interview_type: null, note: null, source: null });

export default function TrackRules() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [univs, setUnivs] = useState<string[]>([]);
  const [tracks, setTracks] = useState<string[]>([]);
  const [edit, setEdit] = useState<Rule | null>(null);
  const [q, setQ] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [hits, setHits] = useState<number | null>(null);
  const { toast } = useUi();

  const load = () => supabase.from('track_rules').select('*').order('univ_name').order('track_name').order('dept_regex', { nullsFirst: true })
    .then(({ data }) => setRules((data ?? []) as Rule[]));
  useEffect(() => {
    load();
    supabase.from('universities').select('name').order('name').limit(1000).then(({ data }) => setUnivs((data ?? []).map((u: { name: string }) => u.name)));
  }, []);

  // 대학을 고르면 그 대학의 전형 이름 목록을 보여 주고, 이 규칙이 붙을 학과 수를 미리 셈
  useEffect(() => {
    if (!edit?.univ_name) { setTracks([]); setHits(null); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.from('univ_rows').select('track,dept').eq('univ', edit.univ_name).limit(1000);
      const rows = (data ?? []) as { track: string; dept: string }[];
      setTracks([...new Set(rows.map((r) => r.track))].sort((a, b) => a.localeCompare(b, 'ko')));
      if (!edit.track_name) { setHits(null); return; }
      let re: RegExp | null = null;
      try { re = edit.dept_regex ? new RegExp(edit.dept_regex) : null; } catch { setHits(-1); return; }
      setHits(rows.filter((r) => r.track.startsWith(edit.track_name) && (!re || re.test(r.dept))).length);
    }, 300);
    return () => clearTimeout(t);
  }, [edit?.univ_name, edit?.track_name, edit?.dept_regex]);

  const shown = useMemo(() => { const k = q.trim(); return k ? rules.filter((r) => `${r.univ_name} ${r.track_name} ${r.dept_regex ?? ''}`.includes(k)) : rules; }, [rules, q]);
  const set = (k: keyof Rule, v: string) => setEdit((e) => e && ({ ...e, [k]: k === 'school_year' ? +v : (v.trim() === '' && k !== 'csat_min' ? null : v) }));

  const save = async () => {
    if (!edit) return;
    if (!edit.univ_name || !edit.track_name) { setErr('대학과 전형 이름을 넣어 주세요.'); return; }
    if (hits === -1) { setErr('학과 조건의 형식이 맞지 않아요.'); return; }
    setBusy(true); setErr('');
    const { id, updated_at, ...body } = edit;
    const row = { ...body, csat_min: body.csat_min.trim() || 'X', updated_at: new Date().toISOString() };
    const { error } = id ? await supabase.from('track_rules').update(row).eq('id', id) : await supabase.from('track_rules').insert(row);
    setBusy(false);
    if (error) { setErr('저장하지 못했어요. 관리자 권한을 확인해 주세요.'); return; }
    toast('전형 규칙을 저장했어요'); setEdit(null); load();
  };
  const remove = async (r: Rule) => {
    if (!r.id || !confirm(`${r.univ_name} ${r.track_name}${r.dept_regex ? ` (${r.dept_regex})` : ''} 규칙을 지울까요?`)) return;
    const { error } = await supabase.from('track_rules').delete().eq('id', r.id);
    if (error) toast('지우지 못했어요'); else { toast('지웠어요'); load(); }
  };

  return (<>
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div><h3>전형 규칙 (모집요강)</h3>
          <p className="mute" style={{ marginTop: 6 }}>대학·전형마다 수능 최저, 전형 방법, 면접을 적어 두면 대학 찾기 화면에 바로 붙어요. 전형 이름은 앞부분만 같아도 맞춰져요. 특정 학과만 다르면 학과 조건을 따로 한 줄 더 만드세요.</p></div>
        <button className="btn p" onClick={() => { setErr(''); setEdit(empty()); }}><Plus size={20} />규칙 추가</button>
      </div>
      <div className="sbox" style={{ marginTop: 14 }}><Search size={20} /><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="대학, 전형 검색" /></div>
      <div className="tbl scroll" style={{ marginTop: 12 }}><table className="stack">
        <thead><tr><th>학년도</th><th>대학</th><th>전형</th><th>학과 조건</th><th>수능 최저</th><th>면접 유형</th><th>출처</th><th></th></tr></thead>
        <tbody>{shown.length ? shown.map((r) => (
          <tr key={r.id}>
            <td>{r.school_year}</td><td>{r.univ_name}</td><td>{r.track_name}</td><td>{r.dept_regex ?? <span className="mute">전체</span>}</td>
            <td>{r.csat_min === 'X' ? <span className="chip g">X</span> : <span className="chip csat">{r.csat_min}</span>}</td>
            <td>{r.interview_type ?? r.interview ?? '-'}</td><td className="small mute">{r.source ?? '-'}</td>
            <td style={{ whiteSpace: 'nowrap' }}>
              <button className="icon-btn" aria-label="고치기" onClick={() => { setErr(''); setEdit({ ...r }); }}><Pencil size={18} /></button>
              <button className="icon-btn" aria-label="지우기" onClick={() => remove(r)}><Trash2 size={18} /></button></td>
          </tr>)) : <tr><td colSpan={8} className="mute" style={{ textAlign: 'center', padding: 30 }}>등록된 규칙이 없어요.</td></tr>}</tbody>
      </table></div>
    </div>

    <div className={`drawer wide ${edit ? 'on' : ''}`} role="dialog" aria-label="전형 규칙 편집">
      {edit && (<>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>{edit.id ? '규칙 고치기' : '규칙 추가'}</h2><button className="icon-btn" aria-label="닫기" onClick={() => setEdit(null)}><X /></button></div>
        <label className="f" htmlFor="rY">입시 학년도</label><input className="in" id="rY" type="number" value={edit.school_year} onChange={(e) => set('school_year', e.target.value)} />
        <label className="f" htmlFor="rU">대학</label><input className="in" id="rU" list="rUl" value={edit.univ_name} onChange={(e) => set('univ_name', e.target.value)} placeholder="예) 고려대학교(서울)" />
        <datalist id="rUl">{univs.map((u) => <option key={u} value={u} />)}</datalist>
        <label className="f" htmlFor="rT">전형 이름 (앞부분)</label><input className="in" id="rT" list="rTl" value={edit.track_name} onChange={(e) => set('track_name', e.target.value)} placeholder="예) 학교추천" />
        <datalist id="rTl">{tracks.map((t) => <option key={t} value={t} />)}</datalist>
        <label className="f" htmlFor="rD">학과 조건 (비우면 전형 전체)</label><input className="in" id="rD" value={edit.dept_regex ?? ''} onChange={(e) => set('dept_regex', e.target.value)} placeholder="예) 의학과  /  여러 개는 간호|약학" />
        {hits != null && <p className="hint">{hits === -1 ? '학과 조건 형식이 맞지 않아요.' : `지금 자료에서 ${hits}개 학과에 붙어요.`}</p>}
        <label className="f" htmlFor="rC">수능 최저</label><input className="in" id="rC" value={edit.csat_min} onChange={(e) => set('csat_min', e.target.value)} placeholder="없으면 X, 있으면 예) 3합 7 (탐1), 한국사 4" />
        <label className="f" htmlFor="rM">전형 방법</label><input className="in" id="rM" value={edit.method ?? ''} onChange={(e) => set('method', e.target.value)} placeholder="예) 교과 80 + 서류 20" />
        <label className="f" htmlFor="rIT">면접 유형</label>
        <input className="in" id="rIT" list="rITl" value={edit.interview_type ?? ''} onChange={(e) => set('interview_type', e.target.value)} placeholder="골라 쓰거나 직접 입력" />
        <datalist id="rITl">{['없음', '제시문 기반 면접', '제출서류 기반 면접', '서류 확인 면접', 'MMI(다중미니면접)', '인성 면접', '전공 적성 면접', '교직 적성 면접', '실기·구술'].map((x) => <option key={x} value={x} />)}</datalist>
        <label className="f" htmlFor="rI">면접 비중·방식</label><input className="in" id="rI" value={edit.interview ?? ''} onChange={(e) => set('interview', e.target.value)} placeholder="예) 없음 / 2단계 면접 30%" />
        <label className="f" htmlFor="rN">참고</label><textarea className="in" id="rN" rows={3} value={edit.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder="추천 인원, 지원 자격 등" />
        <label className="f" htmlFor="rS">출처</label><input className="in" id="rS" value={edit.source ?? ''} onChange={(e) => set('source', e.target.value)} placeholder="예) 2027 고려대 수시 모집요강 p.12" />
        {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
        <button className="btn p" style={{ marginTop: 16, width: '100%' }} onClick={save} disabled={busy}><Save size={20} />{busy ? '저장 중' : '저장'}</button>
      </>)}
    </div>
  </>);
}
