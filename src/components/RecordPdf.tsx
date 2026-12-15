import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, Download, FileText, Printer, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { Msg } from '../lib/ui';
import { Entry, PPage, keywords, parseRecord } from '../lib/recordParse';

type Report = { count: number; rasterPages: number[]; noTextPages: number[]; regions?: number };
const ENGINE = `${import.meta.env.BASE_URL}vendor/redact-engine.js`;
const AREA_ORDER = { 세특: 0, 창체: 1, 행특: 2 } as const;

/** 생기부 PDF: 개인정보 지정 영역 삭제(광문고 진학부 자동삭제기 엔진) → 학생 확인용 인쇄 + 학년·학기·과목별 핵심 활동 정리.
 *  파일은 이 브라우저 안에서만 처리하고 서버로 보내지 않음 */
export default function RecordPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [pct, setPct] = useState(0); const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [pdfUrl, setPdfUrl] = useState(''); const [preview, setPreview] = useState(''); const [report, setReport] = useState<Report | null>(null);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [q, setQ] = useState(''); const [grade, setGrade] = useState<number | 0>(0); const [area, setArea] = useState<'all' | Entry['area']>('all');
  const [hot, setHot] = useState(false);
  const worker = useRef<Worker | null>(null);
  const stop = () => { worker.current?.terminate(); worker.current = null; };
  useEffect(() => () => { stop(); }, []);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const reset = () => { stop(); setFile(null); setPdfUrl(''); setPreview(''); setReport(null); setEntries(null); setErr(''); setBusy(false); setQ(''); };
  const run = async (f: File) => {
    reset(); setFile(f);
    const head = new TextDecoder('latin1').decode(new Uint8Array(await f.slice(0, 1024).arrayBuffer()));
    if (!/\.pdf$/i.test(f.name) || !head.includes('%PDF-')) { setErr('PDF 파일을 골라 주세요.'); return; }
    setBusy(true); setPct(0); setStatus('PDF 처리 엔진 준비 중 (처음 한 번은 14MB를 내려받아요)');
    const orig = await f.arrayBuffer();
    const w = new Worker(ENGINE); worker.current = w;
    w.onerror = (e) => { e.preventDefault(); setErr('PDF 처리 엔진을 실행하지 못했어요. 최신 Chrome이나 Edge에서 다시 해 주세요.'); setBusy(false); stop(); };
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') { const b = orig.slice(0); w.postMessage({ type: 'process', bytes: b }, [b]); }
      else if (m.type === 'progress') {
        setPct(m.pct); setStatus(m.stage === 'process' ? `${m.total}쪽 중 ${m.page}쪽 개인정보 지우는 중` : m.stage === 'verify' ? `${m.total}쪽 중 ${m.page}쪽 결과 확인 중` : m.stage === 'done' ? '결과 준비 완료' : '새 PDF 저장 중');
      } else if (m.type === 'done') {
        setPdfUrl(URL.createObjectURL(new Blob([m.pdf], { type: 'application/pdf' })));
        setPreview(URL.createObjectURL(new Blob([m.preview], { type: 'image/png' })));
        setReport(m.report); setStatus('본문 글자 읽는 중');
        const b = orig.slice(0); w.postMessage({ type: 'extract', bytes: b }, [b]);
      } else if (m.type === 'text') {
        try { setEntries(parseRecord(m.pages as PPage[])); } catch { setEntries([]); }
        setBusy(false); stop();
      } else if (m.type === 'error') { setErr(m.message); setBusy(false); stop(); }
    };
  };

  const printPdf = () => {
    if (!pdfUrl) return;
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0'; fr.src = pdfUrl;
    fr.onload = () => { try { fr.contentWindow?.focus(); fr.contentWindow?.print(); } catch { window.open(pdfUrl, '_blank'); } setTimeout(() => fr.remove(), 60000); };
    document.body.appendChild(fr);
  };
  const download = () => { const a = document.createElement('a'); a.href = pdfUrl; a.download = (file?.name.replace(/\.pdf$/i, '') ?? '생활기록부') + '_개인정보삭제.pdf'; a.click(); };
  const printSummary = () => { document.body.classList.add('print-summary'); window.print(); setTimeout(() => document.body.classList.remove('print-summary'), 500); };

  const kw = useMemo(() => (entries ? keywords(entries) : []), [entries]);
  const shown = useMemo(() => (entries ?? []).filter((e) => (!grade || e.grade === grade) && (area === 'all' || e.area === area) && (!q || e.text.includes(q) || e.label.includes(q)))
    .sort((a, b) => (a.grade ?? 9) - (b.grade ?? 9) || AREA_ORDER[a.area] - AREA_ORDER[b.area] || (a.semester ?? 0) - (b.semester ?? 0)), [entries, grade, area, q]);
  const grades = [...new Set((entries ?? []).map((e) => e.grade).filter((g): g is number => g != null))].sort();
  const hl = (s: string) => (q ? s.split(q).flatMap((p, i) => (i ? [<mark key={i}>{q}</mark>, p] : [p])) : s);

  return (
    <div className="card rec-pdf" style={{ marginTop: 16 }}>
      <h3><ShieldCheck size={20} color="var(--navy)" />생활기록부 PDF 정리</h3>
      <p className="mute" style={{ marginTop: 6 }}>나이스에서 출력한 생기부 PDF를 올리면 반·번호·이름·사진·인적사항과 쪽 아래 출력 정보를 지운 학생 확인용 PDF를 만들고, 학년·학기·과목별로 무엇을 했는지 짧게 정리해요. <b>파일은 이 브라우저 안에서만 처리하고 서버로 보내지 않아요.</b></p>

      {!report && (
        <label className={`drop ${hot ? 'hot' : ''}`} style={{ marginTop: 14 }}
          onDragOver={(e) => { e.preventDefault(); setHot(true); }} onDragLeave={() => setHot(false)}
          onDrop={(e) => { e.preventDefault(); setHot(false); const f = e.dataTransfer.files[0]; if (f && !busy) run(f); }}>
          <FileText /><b>{file ? file.name : '생기부 PDF 선택 또는 끌어다 놓기'}</b><span className="mute small">나이스 출력 서식 PDF 한 개</span>
          <input type="file" accept=".pdf,application/pdf" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) run(f); e.target.value = ''; }} />
        </label>
      )}
      {busy && <div style={{ marginTop: 12 }}><p className="small">{status}</p><progress max={100} value={pct} style={{ width: '100%' }} /></div>}
      {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}

      {report && (<>
        <Msg kind="ok"><ShieldCheck size={20} /><span>{report.count}쪽 처리 완료. 1쪽 반·번호·담임·사진, 인적·학적사항, 모든 쪽 아래 학교·출력 정보를 지웠어요.{report.rasterPages.length ? ' 1쪽은 화면 보존을 위해 이미지로 저장했어요.' : ''}</span></Msg>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <button className="btn p" onClick={printPdf}><Printer size={18} />학생 확인용 인쇄</button>
          <button className="btn g" onClick={download}><Download size={18} />개인정보 삭제 PDF 저장</button>
          {entries && entries.length > 0 && <button className="btn g" onClick={printSummary}><Printer size={18} />키워드 정리 인쇄</button>}
          <button className="btn g" onClick={reset}><RotateCcw size={18} />다른 파일</button>
        </div>
        <details style={{ marginTop: 12 }}><summary>지운 첫 쪽 미리보기</summary><img src={preview} alt="개인정보를 지운 첫 쪽" style={{ maxWidth: '100%', border: '1px solid var(--line)', borderRadius: 10, marginTop: 8 }} /></details>
      </>)}

      {entries && (entries.length === 0 ? <p className="mute" style={{ marginTop: 16 }}>본문 글자를 찾지 못했어요. 스캔한 이미지 PDF이거나 나이스 출력 서식이 아닐 수 있어요.</p> : (
        <div className="print-area" style={{ marginTop: 20 }}>
          <h3 className="print-only">생활기록부 활동 정리 (학생 확인용)</h3>
          <div className="kw">{kw.map(([k, n]) => <button key={k} className={`pill ${q === k ? 'on' : ''}`} onClick={() => setQ(q === k ? '' : k)}>{k} <span className="mute">{n}</span></button>)}</div>
          <div className="res-top no-print" style={{ marginTop: 12 }}>
            <div className="sbox"><Search size={20} /><input className="in" value={q} onChange={(e) => setQ(e.target.value.trim())} placeholder="낱말로 찾기 (예: 알고리즘)" /></div>
            <select className="in" style={{ width: 'auto' }} value={grade} onChange={(e) => setGrade(+e.target.value)}><option value={0}>전체 학년</option>{grades.map((g) => <option key={g} value={g}>{g}학년</option>)}</select>
            <select className="in" style={{ width: 'auto' }} value={area} onChange={(e) => setArea(e.target.value as typeof area)}><option value="all">전체 영역</option><option value="세특">교과 세특</option><option value="창체">창체</option><option value="행특">행동특성</option></select>
          </div>
          <ul className="rec-list">{shown.map((e, i) => (
            <li key={i}>
              <div className="rec-h"><span className={`chip ${e.area === '세특' ? 'n' : e.area === '창체' ? 'r' : 'g'}`}>{e.area}</span>
                <b>{[e.grade ? `${e.grade}학년` : null, e.semester ? `${e.semester}학기` : null, e.label].filter(Boolean).join(' · ')}</b></div>
              <ul className="pts">{e.points.map((p, k) => <li key={k}>{hl(p)}</li>)}</ul>
              <details className="no-print"><summary className="small mute">원문 보기</summary><p className="small" style={{ marginTop: 6, lineHeight: 1.7 }}>{hl(e.text)}</p></details>
            </li>))}</ul>
          <p className="sample">핵심 활동은 문장에서 '무엇을 했는지'를 규칙으로 뽑은 거예요. 표현이 어색하면 원문 보기로 확인해 주세요.</p>
        </div>
      ))}
      <p className="sample" style={{ marginTop: 10 }}>개인정보 삭제 엔진: 광문고등학교 진학부 「생활기록부 개인정보 자동삭제기」 v1.2 (MuPDF, AGPL-3.0) · <a href={`${import.meta.env.BASE_URL}vendor/redact-engine.LICENSE.txt`} target="_blank" rel="noreferrer">오픈소스 안내</a></p>
    </div>
  );
}
