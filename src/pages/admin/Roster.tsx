import { useEffect, useState } from 'react';
import { Check, CircleAlert, FileSpreadsheet, Upload, Users } from 'lucide-react';
import { callFn } from '../../lib/supabase';
import { Msg, useUi } from '../../lib/ui';
import { parseRosterSheets, readWorkbook, summarize, RosterParse } from '../../lib/roster';

const thisYear = () => { const d = new Date(); return d.getMonth() + 1 >= 3 ? d.getFullYear() : d.getFullYear() - 1; };

export default function Roster() {
  const [year, setYear] = useState(thisYear());
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<RosterParse | null>(null);
  const [includeReview, setIncludeReview] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [hot, setHot] = useState(false);
  const [result, setResult] = useState<Record<string, number> | null>(null);
  const { toast } = useUi();

  const read = async (f: File) => {
    setErr(''); setParsed(null); setResult(null); setFile(f);
    try {
      const sheets = await readWorkbook(await f.arrayBuffer());
      const p = parseRosterSheets(sheets.map((s) => s.rows));
      if (!p.rows.length) setErr('학년-반 머리글(예: 2-11 담임)과 번호·이름 열을 찾지 못했어요. 엑셀(.xlsx) 명렬표인지 확인해 주세요.');
      else setParsed(p);
    } catch { setErr('파일을 읽지 못했어요. .xlsx 형식으로 저장해서 다시 올려 주세요.'); }
  };

  const save = async () => {
    if (!parsed) return;
    setBusy(true);
    try {
      const rows = includeReview ? [...parsed.rows, ...parsed.review] : parsed.rows;
      const r = await callFn('roster-import', { action: 'import', school_year: year, rows, file_name: file?.name, counts: { skipped: parsed.skipped.length, review_dates: parsed.review.length } });
      setResult(r.result); toast('명렬을 반영했어요');
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const s = parsed && summarize(parsed);
  return (<>
    <div className="card">
      <h3>학년도 명렬 올리기</h3>
      <p className="mute" style={{ marginTop: 6 }}>학교 전체명렬표 엑셀을 그대로 올려요. 학년별 시트의 "학년-반 담임" 머리글과 번호·이름 열을 읽어서 학번을 만들어요. 파일은 이 브라우저에서 읽고, 학번·이름만 서버로 보내요.</p>
      <div className="row" style={{ marginTop: 6 }}><div><label className="f" htmlFor="rY">학년도</label>
        <select className="in" id="rY" value={year} onChange={(e) => setYear(+e.target.value)}>{[thisYear() + 1, thisYear(), thisYear() - 1].map((y) => <option key={y}>{y}</option>)}</select></div></div>
      <label className={`drop ${hot ? 'hot' : ''}`} style={{ marginTop: 16 }}
        onDragOver={(e) => { e.preventDefault(); setHot(true); }} onDragLeave={() => setHot(false)}
        onDrop={(e) => { e.preventDefault(); setHot(false); const f = e.dataTransfer.files[0]; if (f) read(f); }}>
        <FileSpreadsheet /><b>{file ? file.name : '명렬표 엑셀 선택 또는 끌어다 놓기'}</b><span className="mute small">.xlsx</span>
        <input type="file" accept=".xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); }} />
      </label>
      {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
      {parsed && s && (<>
        <Msg kind="ok"><Check size={20} /><span><b>{parsed.rows.length}명</b>을 읽었어요. {Object.entries(s.byGrade).map(([g, n]) => `${g}학년 ${n}명`).join(', ')}, {s.classes}개 반. 자퇴·전출 등 {parsed.skipped.length}명은 뺐어요.</span></Msg>
        {parsed.review.length > 0 && (
          <Msg kind="warn"><CircleAlert size={20} /><span>이름 옆에 날짜가 적힌 <b>{parsed.review.length}명</b>은 기본으로 빼 두었어요. 이 학생들을 빼야 현황표 인원과 맞는 경우가 많아요.
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, color: 'var(--ink)' }}><input type="checkbox" checked={includeReview} onChange={(e) => setIncludeReview(e.target.checked)} />이 학생들도 포함하기</label></span></Msg>
        )}
        <p className="hint">개인정보 보호를 위해 미리보기에는 학번만 보여 드려요.</p>
        <div className="pills" style={{ marginTop: 8 }}>{parsed.rows.slice(0, 12).map((r) => <span key={`${r.grade}${r.class_no}${r.number}`} className="chip g">{r.grade}{String(r.class_no).padStart(2, '0')}{String(r.number).padStart(2, '0')}</span>)}<span className="chip g">…</span></div>
        <button className="btn p" style={{ marginTop: 14 }} onClick={save} disabled={busy}><Upload size={20} />{busy ? '반영 중' : `${year}학년도 명렬로 확정`}</button>
      </>)}
      {result && <Msg kind="info"><Check size={20} /><span>작년 학생과 연결 {result.linked}명, 새 학생 {result.created}명, 변동 없음 {result.unchanged}명, 확인 필요 {result.review}명이에요.</span></Msg>}
    </div>
    <Review refreshKey={result} />
  </>);
}

type Rv = { id: string; grade: number; class_no: number; number: number; name: string; candidates: string[] };
type Cand = { student_id: string; school_year: number; student_no: string };
function Review({ refreshKey }: { refreshKey: unknown }) {
  const [data, setData] = useState<{ reviews: Rv[]; candidates: Cand[] } | null>(null);
  const [pick, setPick] = useState<Record<string, string>>({});
  const { toast } = useUi();
  const load = () => callFn('roster-import', { action: 'review_list' }).then(setData).catch(() => setData({ reviews: [], candidates: [] }));
  useEffect(() => { load(); }, [refreshKey]);
  if (!data || !data.reviews.length) return null;
  const label = (sid: string) => { const c = data.candidates.find((x) => x.student_id === sid); return c ? `${c.school_year}학년도 ${c.student_no}` : sid.slice(0, 8); };
  const resolve = async (r: Rv) => {
    const v = pick[r.id] ?? r.candidates[0];
    try { await callFn('roster-import', { action: 'resolve', id: r.id, student_id: v === 'new' ? null : v }); toast('연결했어요'); load(); }
    catch (e: any) { toast(e.message); }
  };
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <h3>학년도 전환: 동명이인 확인</h3>
      <p className="mute small" style={{ marginTop: 4 }}>작년 한 학년 아래에 같은 이름이 여러 명이라 자동으로 잇지 못했어요. 맞는 학생을 골라 주세요.</p>
      <div className="list">{data.reviews.map((r) => (
        <div className="li" key={r.id}>
          <span className="av"><Users size={20} /></span>
          <div className="meta"><b>{r.grade}{String(r.class_no).padStart(2, '0')}{String(r.number).padStart(2, '0')} {r.name}</b><span className="mute small">새 학번</span></div>
          <select className="in" style={{ flex: '1 1 220px', height: 44 }} value={pick[r.id] ?? r.candidates[0]} onChange={(e) => setPick({ ...pick, [r.id]: e.target.value })}>
            {r.candidates.map((c) => <option key={c} value={c}>{label(c)} {r.name}</option>)}
            <option value="new">새 학생으로 등록</option>
          </select>
          <button className="btn p sm" onClick={() => resolve(r)}>확정</button>
        </div>
      ))}</div>
    </div>
  );
}
