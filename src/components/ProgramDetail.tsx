import { Fragment, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { f2 } from '../lib/grade';
import { TYPE_DESC, UnivRow } from '../lib/univ';

type Band = { year: number; band: number; passed: number; failed: number };
type Hist = { school_year: number; source: string; quota: number | null; comp_rate: number | null; cut70_5: number | null; cut70_raw: number | null; cut_pct50: number | null; cut_pct70: number | null };
const HIDE = new Set(['컷 기준', '모집인원(원문)', '대학산출 만점', '대학산출 배치점', '종합전형 자체계산', '경쟁률2025']);

/** 대학·학과 찾기와 원서 전략이 함께 쓰는 전형 상세 창 */
export default function ProgramDetail({ row, onClose }: { row: UnivRow | null; onClose: () => void }) {
  const [bands, setBands] = useState<Band[] | null>(null);
  const [hist, setHist] = useState<Hist[]>([]);
  useEffect(() => {
    setBands(null);
    if (!row) return;
    supabase.rpc('program_outcomes', { p_program: row.id }).then(({ data }) => setBands((data as Band[]) ?? []));
    setHist([]);
    supabase.from('univ_history').select('school_year,source,quota,comp_rate,cut70_5,cut70_raw,cut_pct50,cut_pct70').eq('id', row.id).order('school_year', { ascending: false }).then(({ data }) => setHist((data as Hist[]) ?? []));
  }, [row?.id]);
  const r = row;
  const jungsi = r?.type === '정시';
  const years = bands ? [...new Set(bands.map((b) => b.year))] : [];
  return (
    <div className={`drawer wide ${r ? 'on' : ''}`} role="dialog" aria-label="전형 상세">
      {r && (<>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><span className="chip n">{r.type}</span><span className="chip g">{r.track}</span>{jungsi && r.jungsi_group && <span className="chip g">{r.jungsi_group}군</span>}</div>
          <button className="icon-btn" aria-label="닫기" onClick={onClose}><X /></button>
        </div>
        <h2 style={{ marginTop: 14 }}>{r.univ} {r.dept}</h2>
        <p className="mute small" style={{ marginTop: 4 }}>{r.region} · {r.major_l} · {r.major_m}</p>

        <div className="kpis" style={{ marginTop: 16 }}>
          <div className="kpi"><span>모집 인원 (올해)</span><b>{r.quota ?? '-'}</b><em>명</em></div>
          <div className="kpi"><span>경쟁률 (작년)</span><b>{r.comp_rate != null ? Number(r.comp_rate).toFixed(2) : '-'}</b><em>{r.extra?.['경쟁률2025'] ? `재작년 ${r.extra['경쟁률2025']}` : ' '}</em></div>
          {jungsi
            ? <div className="kpi"><span>70% 컷 백분위</span><b>{r.cut_pct70 != null ? Number(r.cut_pct70).toFixed(1) : '-'}</b><em>{r.cut_pct50 != null ? `50% ${Number(r.cut_pct50).toFixed(1)}` : ' '}</em></div>
            : <div className="kpi"><span>배치등급 (5등급)</span><b>{r.cut70_5 != null ? f2(Number(r.cut70_5)) : '-'}</b><em>{r.cut70_raw != null ? `9등급 ${f2(Number(r.cut70_raw))}` : ' '}</em></div>}
        </div>

        <h3 className="dh">연도별 입결</h3>
        {hist.length > 1 ? <table className="mini"><thead><tr><th>입결 학년도</th><th className="n">모집</th><th className="n">경쟁률</th><th className="n">{jungsi ? '70% 백분위' : '5등급 컷'}</th><th className="n">{jungsi ? '50% 백분위' : '9등급 컷'}</th></tr></thead>
          <tbody>{hist.map((h) => <tr key={h.school_year}><td>{h.school_year}{h.school_year === r.school_year ? ' (표에 표시)' : ''}</td><td className="n">{h.quota ?? '-'}</td><td className="n">{h.comp_rate != null ? Number(h.comp_rate).toFixed(2) : '-'}</td>
            <td className="n">{jungsi ? (h.cut_pct70 ?? '-') : h.cut70_5 != null ? f2(Number(h.cut70_5)) : '-'}</td><td className="n">{jungsi ? (h.cut_pct50 ?? '-') : h.cut70_raw != null ? f2(Number(h.cut70_raw)) : '-'}</td></tr>)}</tbody></table>
          : <p className="dp mute">지금은 {r.school_year ?? ''}학년도 입결만 있어요. 새 학년도 입결이 들어오면 표에는 최신 입결이 나오고, 여기서 이전 연도와 비교할 수 있어요.</p>}

        <h3 className="dh">전형 설명</h3>
        <p className="dp">{TYPE_DESC[r.type] ?? ''}</p>
        <dl className="dl">
          <dt>전형 방법</dt><dd>{r.method ?? <span className="mute">모집요강 반영 전이에요</span>}</dd>
          <dt>면접</dt><dd>{r.interview_type ? <>{r.interview_type}{r.interview && !/^없음/.test(r.interview) ? ` · ${r.interview}` : ''}</> : r.interview ?? <span className="mute">모집요강 반영 전이에요</span>}{r.rule_note && <span className="orig">{r.rule_note}</span>}</dd>
          {!jungsi && <><dt>수능 최저</dt><dd>{r.csat_min == null ? <span className="mute">모집요강 반영 전이에요</span> : r.csat_min === 'X' ? '없음' : r.csat_min}</dd></>}
          {jungsi && <>
            <dt>반영 비율</dt><dd>{r.ratio ?? '-'}</dd>
            <dt>영어 반영</dt><dd>{r.eng_method ?? '-'}</dd>
            <dt>정성평가</dt><dd>{r.qualitative ? '반영 (면접·서류)' : '미반영'}</dd>
            <dt>내신 반영</dt><dd>{r.school_record ? '반영' : '미반영'}</dd>
          </>}
          {Object.entries(r.extra ?? {}).filter(([k]) => !HIDE.has(k)).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{String(v)}</dd></Fragment>)}
        </dl>

        <h3 className="dh">광문고 선배 합불 (등급별)</h3>
        {bands == null ? <p className="mute small">불러오는 중이에요.</p>
          : !bands.length ? <p className="dp mute">아직 이 전형에 지원한 광문고 기록이 없어요. 합격 결과 자료가 들어오면 등급 구간별로 보여 드려요.</p>
          : years.map((y) => <div key={y} style={{ marginTop: 8 }}><b className="small">{y}학년도</b>
              <table className="mini"><thead><tr><th>내신(5등급)</th><th className="n">합격</th><th className="n">불합격</th></tr></thead>
                <tbody>{bands.filter((b) => b.year === y).map((b) => <tr key={b.band}><td>{f2(Number(b.band))} ~ {f2(Number(b.band) + 0.24)}</td><td className="n ok">{b.passed}</td><td className="n">{b.failed}</td></tr>)}</tbody></table></div>)}
        <p className="sample" style={{ marginTop: 18 }}>입결 출처: {r.source}{r.rule_source ? ` / 전형 규칙: ${r.rule_year}학년도 ${r.rule_source}` : ''}</p>
      </>)}
    </div>
  );
}
