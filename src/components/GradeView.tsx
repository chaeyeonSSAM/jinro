import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { f2 } from '../lib/grade';

type G = { rank_grade: number | null; raw_score: number | null; pct: number | null; rank_no: number | null; rank_total: number | null;
  subjects: { name: string; area: string; credits: number | null; grade: number; semester: number; school_year: number } };
type T = { school_year: number; grade: number; semester: number; avg_all: number | null; avg_core: number | null; credits: number | null };
type M = { exam_date: string; school_year: number; grade_level: number; month: number; subject: string; raw_score: number | null; std_score: number | null; percentile: number | null; grade: number | null; rank_no: number | null };
export type Summary = { avg_all: number | null; avg_core: number | null; terms: number } | null;

const MOCK_ORDER = ['국어', '수학', '영어', '한국사', '사회탐구', '과학탐구'];

/** 학생 한 명의 내신·모의고사. 학생·학부모는 본인 것만, 교사는 누구나 (DB 권한으로 막혀 있음) */
export function useGradeSummary(studentId: string | null | undefined) {
  const [s, setS] = useState<Summary>(null);
  useEffect(() => {
    if (!studentId) return;
    supabase.from('grade_total_avg').select('avg_all, avg_core, terms').eq('student_id', studentId).maybeSingle().then(({ data }) => setS(data as Summary));
  }, [studentId]);
  return s;
}

export default function GradeView({ studentId }: { studentId: string }) {
  const [grades, setGrades] = useState<G[] | null>(null);
  const [terms, setTerms] = useState<T[]>([]);
  const [mocks, setMocks] = useState<M[]>([]);
  const [tab, setTab] = useState<'school' | 'mock'>('school');
  const total = useGradeSummary(studentId);

  useEffect(() => {
    setGrades(null);
    Promise.all([
      supabase.from('grades').select('rank_grade, raw_score, pct, rank_no, rank_total, subjects(name, area, credits, grade, semester, school_year)').eq('student_id', studentId),
      supabase.from('grade_term_avg').select('*').eq('student_id', studentId).order('grade').order('semester'),
      supabase.from('mock_exams').select('exam_date, school_year, grade_level, month, subject, raw_score, std_score, percentile, grade, rank_no').eq('student_id', studentId).order('exam_date'),
    ]).then(([g, t, m]) => { setGrades((g.data as unknown as G[]) ?? []); setTerms((t.data as T[]) ?? []); setMocks((m.data as M[]) ?? []); });
  }, [studentId]);

  const byTerm = useMemo(() => {
    const m = new Map<string, G[]>();
    (grades ?? []).forEach((g) => { const k = `${g.subjects.grade}-${g.subjects.semester}`; if (!m.has(k)) m.set(k, []); m.get(k)!.push(g); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [grades]);
  const exams = useMemo(() => {
    const m = new Map<string, M[]>();
    mocks.forEach((x) => { const k = `${x.grade_level}학년 ${x.month}월`; if (!m.has(k)) m.set(k, []); m.get(k)!.push(x); });
    return [...m.entries()];
  }, [mocks]);

  if (!grades) return <div className="center"><div className="spin" /></div>;
  return (<>
    <div className="kpis">
      <div className="kpi"><span>국영수사과 평균</span><b>{total?.avg_core != null ? f2(Number(total.avg_core)) : '-'}</b><em>5등급, 학점 가중</em></div>
      <div className="kpi"><span>전 과목 평균</span><b>{total?.avg_all != null ? f2(Number(total.avg_all)) : '-'}</b><em>등급 있는 과목만</em></div>
      <div className="kpi"><span>반영 학기</span><b>{total?.terms ?? 0}</b><em>학기</em></div>
      <div className="kpi"><span>모의고사</span><b>{exams.length}</b><em>회</em></div>
    </div>
    <div className="seg" style={{ maxWidth: 320, margin: '18px 0 12px' }}>
      <button className={tab === 'school' ? 'on' : ''} onClick={() => setTab('school')}>내신</button>
      <button className={tab === 'mock' ? 'on' : ''} onClick={() => setTab('mock')}>모의고사</button>
    </div>
    {tab === 'school' && (!byTerm.length ? <p className="mute">아직 올라온 내신 성적이 없어요.</p> : byTerm.map(([k, list]) => {
      const [g, s] = k.split('-').map(Number); const t = terms.find((x) => x.grade === g && x.semester === s);
      return <div className="card" key={k} style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <h3>{g}학년 {s}학기 <span className="mute small" style={{ fontWeight: 500 }}>{list[0].subjects.school_year}학년도</span></h3>
          <span className="small">국영수사과 <b>{t?.avg_core != null ? f2(Number(t.avg_core)) : '-'}</b> · 전 과목 <b>{t?.avg_all != null ? f2(Number(t.avg_all)) : '-'}</b></span>
        </div>
        <div className="scroll" style={{ marginTop: 10 }}><table className="stack"><thead><tr><th>과목</th><th>교과</th><th className="n">학점</th><th className="n">원점수</th><th className="n">등급</th><th className="n">석차</th><th className="n">백분</th></tr></thead>
          <tbody>{list.sort((a, b) => a.subjects.area.localeCompare(b.subjects.area, 'ko')).map((x) => (
            <tr key={x.subjects.name}><td><b>{x.subjects.name}</b></td><td className="mute">{x.subjects.area}</td><td className="n">{x.subjects.credits ?? '-'}</td>
              <td className="n">{x.raw_score ?? '-'}</td><td className="n">{x.rank_grade != null ? <span className={`chip g${x.rank_grade}`}>{x.rank_grade}</span> : <span className="mute">-</span>}</td>
              <td className="n mute">{x.rank_no ? `${x.rank_no}/${x.rank_total}` : '-'}</td><td className="n mute">{x.pct ?? '-'}</td></tr>
          ))}</tbody></table></div>
      </div>;
    }))}
    {tab === 'mock' && (!exams.length ? <p className="mute">아직 올라온 모의고사 성적이 없어요.</p> : (
      <div className="card"><div className="scroll"><table className="stack">
        <thead><tr><th>시험</th>{MOCK_ORDER.map((s) => <th key={s} className="n">{s}</th>)}</tr></thead>
        <tbody>{exams.map(([k, list]) => <tr key={k}><td><b>{k}</b><span className="orig">{list[0].school_year}학년도</span></td>
          {MOCK_ORDER.map((s) => { const x = list.find((y) => y.subject === s); return <td key={s} className="n">{x?.grade != null ? <><span className={`chip g${x.grade}`}>{x.grade}</span><span className="orig">{x.percentile != null ? `백분위 ${x.percentile}` : `원점수 ${x.raw_score ?? '-'}`}</span></> : '-'}</td>; })}
        </tr>)}</tbody></table></div>
        <p className="hint">칸의 숫자는 등급(9등급제)이고, 아래 작은 글씨는 백분위예요. 영어·한국사는 절대평가라 원점수를 보여 드려요.</p>
      </div>
    ))}
  </>);
}
