import { useEffect, useState } from 'react';
import { Check, CircleAlert, FileSpreadsheet, Upload } from 'lucide-react';
import { callFn } from '../../lib/supabase';
import { Msg, useUi } from '../../lib/ui';
import { readWorkbook } from '../../lib/roster';
import { guessMeta, parseMock, parseSchool, Cell, MockRow, SchoolRow } from '../../lib/gradeParse';

type Kind = 'school' | 'mock';
type Parsed = { kind: Kind; rows: (SchoolRow | MockRow)[]; columns: string[]; skipped: number };
type Upload = { kind: Kind; school_year: number; grade: number; term: number; file_name: string; counts: Record<string, number>; created_at: string };
const thisYear = () => { const d = new Date(); return d.getMonth() + 1 >= 3 ? d.getFullYear() : d.getFullYear() - 1; };

export default function Grades() {
  const [kind, setKind] = useState<Kind>('school');
  const [year, setYear] = useState(thisYear()); const [grade, setGrade] = useState(1); const [term, setTerm] = useState(1);
  const [file, setFile] = useState<File | null>(null); const [parsed, setParsed] = useState<Parsed | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [hot, setHot] = useState(false);
  const [result, setResult] = useState<{ matched: number; unmatched: string[]; grades?: number; scores?: number } | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const { toast } = useUi();
  const loadUploads = () => callFn('grades-import', { action: 'uploads' }).then((r) => setUploads(r.uploads)).catch(() => {});
  useEffect(() => { loadUploads(); }, []);

  const read = async (f: File) => {
    setErr(''); setParsed(null); setResult(null); setFile(f);
    if (/\.xls$/i.test(f.name)) { setErr('.xls 파일은 읽을 수 없어요. 엑셀에서 열고 (암호가 있으면 해제한 뒤) "다른 이름으로 저장 → Excel 통합 문서(.xlsx)"로 저장해서 올려 주세요.'); return; }
    try {
      const sheets = await readWorkbook(await f.arrayBuffer());
      const rows = sheets[0].rows as Cell[][];
      // 파일 이름과 첫 줄 제목에서 학년도·학년·학기(월)를 추정
      const title = rows.slice(0, 2).flat().map((v) => (v == null ? '' : String(v))).join(' ');
      const m1 = guessMeta(f.name), m2 = guessMeta(title);
      const k: Kind = m2.kind ?? m1.kind ?? kind; setKind(k);
      const y = m2.year ?? m1.year, g = m2.grade ?? m1.grade, t = k === 'mock' ? (m2.month ?? m1.month) : (m2.semester ?? m1.semester);
      if (y) setYear(y); if (g) setGrade(g); if (t) setTerm(t);
      const p = k === 'mock' ? parseMock(rows) : parseSchool(rows);
      setParsed({ kind: k, ...p });
    } catch (e: any) { setErr(e?.message?.includes('머리글') || e?.message?.includes('열') ? e.message : '파일을 읽지 못했어요. .xlsx 형식인지 확인해 주세요.'); }
  };

  const save = async () => {
    if (!parsed) return;
    setBusy(true); setErr('');
    try {
      const r = await callFn('grades-import', { kind: parsed.kind, school_year: year, grade, [parsed.kind === 'mock' ? 'month' : 'semester']: term, rows: parsed.rows, file_name: file?.name });
      setResult(r.result); toast('성적을 반영했어요'); loadUploads();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const termLabel = (u: { kind: Kind; term: number }) => (u.kind === 'mock' ? `${u.term}월 모의고사` : `${u.term}학기 내신`);
  return (<>
    <div className="card">
      <h3>성적 올리기</h3>
      <p className="mute" style={{ marginTop: 6 }}>나이스에서 받은 <b>학기말 종합성적</b>이나 <b>전국연합학력평가 실채점</b> 엑셀을 그대로 올려요. 열 위치가 달라도 머리글 글자로 찾아요. 파일은 이 브라우저에서 읽고 학번·이름·성적만 서버로 보내요.</p>
      <div className="seg" style={{ marginTop: 14, maxWidth: 360 }}>
        <button className={kind === 'school' ? 'on' : ''} onClick={() => { setKind('school'); setParsed(null); }}>내신</button>
        <button className={kind === 'mock' ? 'on' : ''} onClick={() => { setKind('mock'); setParsed(null); }}>모의고사</button>
      </div>
      <div className="row" style={{ marginTop: 6, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div><label className="f" htmlFor="gY">학년도</label><select className="in" id="gY" value={year} onChange={(e) => setYear(+e.target.value)}>{[thisYear() + 1, thisYear(), thisYear() - 1, thisYear() - 2].map((y) => <option key={y}>{y}</option>)}</select></div>
        <div><label className="f" htmlFor="gG">학년</label><select className="in" id="gG" value={grade} onChange={(e) => setGrade(+e.target.value)}>{[1, 2, 3].map((g) => <option key={g} value={g}>{g}학년</option>)}</select></div>
        <div><label className="f" htmlFor="gT">{kind === 'mock' ? '시행 월' : '학기'}</label>
          <select className="in" id="gT" value={term} onChange={(e) => setTerm(+e.target.value)}>
            {kind === 'mock' ? [3, 4, 5, 6, 7, 9, 10, 11].map((m) => <option key={m} value={m}>{m}월</option>) : [1, 2].map((s) => <option key={s} value={s}>{s}학기</option>)}
          </select></div>
      </div>
      <label className={`drop ${hot ? 'hot' : ''}`} style={{ marginTop: 16 }}
        onDragOver={(e) => { e.preventDefault(); setHot(true); }} onDragLeave={() => setHot(false)}
        onDrop={(e) => { e.preventDefault(); setHot(false); const f = e.dataTransfer.files[0]; if (f) read(f); }}>
        <FileSpreadsheet /><b>{file ? file.name : '성적 엑셀 선택 또는 끌어다 놓기'}</b><span className="mute small">.xlsx (파일 이름이나 제목으로 학년도·학년·학기를 자동으로 골라요)</span>
        <input type="file" accept=".xlsx,.xls" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ''; }} />
      </label>
      {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
      {parsed && (<>
        <Msg kind="ok"><Check size={20} /><span><b>{parsed.rows.length}명</b>의 {parsed.kind === 'mock' ? '모의고사' : '내신'} 성적을 읽었어요. {parsed.kind === 'mock' ? '영역' : '과목'}: {parsed.columns.join(', ')}</span></Msg>
        <p className="hint">{year}학년도 {grade}학년 {parsed.kind === 'mock' ? `${term}월 모의고사` : `${term}학기 내신`}로 반영해요. 맞지 않으면 위에서 고친 뒤 확정하세요. 같은 시험을 다시 올리면 덮어써요.</p>
        <button className="btn p" style={{ marginTop: 10 }} onClick={save} disabled={busy}><Upload size={20} />{busy ? '반영 중' : '이 성적으로 확정'}</button>
      </>)}
      {result && (
        <Msg kind={result.unmatched.length ? 'warn' : 'ok'}><Check size={20} /><span>
          <b>{result.matched}명</b>에게 성적 {(result.grades ?? result.scores ?? 0).toLocaleString()}건을 반영했어요.
          {result.unmatched.length > 0 && <> 명렬에서 찾지 못한 {result.unmatched.length}명은 건너뛰었어요(전출·학번 변경 등): {result.unmatched.slice(0, 8).map((x) => x.split(' ')[0]).join(', ')}{result.unmatched.length > 8 ? ' …' : ''}</>}
        </span></Msg>
      )}
    </div>
    <div className="card" style={{ marginTop: 14 }}>
      <h3>올린 기록</h3>
      {!uploads.length ? <p className="mute" style={{ marginTop: 8 }}>아직 올린 성적이 없어요.</p> : (
        <div className="list" style={{ marginTop: 8 }}>{uploads.map((u) => (
          <div className="li" key={u.created_at}><span className={`chip ${u.kind === 'mock' ? 'w' : 'n'}`}>{u.kind === 'mock' ? '모의' : '내신'}</span>
            <span><b>{u.school_year}학년도 {u.grade}학년 {termLabel(u)}</b> <span className="mute small">{u.counts?.matched ?? 0}명 반영{u.counts?.unmatched ? `, ${u.counts.unmatched}명 건너뜀` : ''}</span></span>
            <span className="meta mute small">{new Date(u.created_at).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
        ))}</div>
      )}
    </div>
  </>);
}
