import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';

type Mock = { exam_date: string; grade_level: number; month: number; subject: string; percentile: number | null; grade: number | null };

/** 정시용: 학생 모의고사에서 국·수·탐 백분위, 영어·한국사 등급을 채우고 직접 고칠 수 있게 */
export function useMockPct(studentId: string | null | undefined) {
  const [mocks, setMocks] = useState<Mock[]>([]);
  const [exam, setExam] = useState('recent3');
  const [pk, setPk] = useState(''); const [pm, setPm] = useState(''); const [pt, setPt] = useState('');
  const [eg, setEg] = useState(''); const [hg, setHg] = useState('');
  useEffect(() => {
    setMocks([]);
    if (!studentId) return;
    supabase.from('mock_exams').select('exam_date, grade_level, month, subject, percentile, grade').eq('student_id', studentId).order('exam_date')
      .then(({ data }) => setMocks((data as Mock[]) ?? []));
  }, [studentId]);
  const examDates = useMemo(() => [...new Set(mocks.map((m) => m.exam_date))].sort().reverse(), [mocks]);
  useEffect(() => {
    if (!mocks.length) { setPk(''); setPm(''); setPt(''); setEg(''); setHg(''); return; }
    const dates = exam === 'recent3' ? examDates.slice(0, 3) : exam === 'latest' ? examDates.slice(0, 1) : [exam];
    const L = mocks.filter((m) => dates.includes(m.exam_date));
    const av = (subj: string[], f: 'percentile' | 'grade') => { const v = L.filter((m) => subj.includes(m.subject) && m[f] != null).map((m) => Number(m[f])); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const s = (x: number | null, d = 1) => (x == null ? '' : x.toFixed(d));
    setPk(s(av(['국어'], 'percentile'))); setPm(s(av(['수학'], 'percentile'))); setPt(s(av(['사회탐구', '과학탐구'], 'percentile')));
    setEg(s(av(['영어'], 'grade'), 0)); setHg(s(av(['한국사'], 'grade'), 0));
  }, [mocks, exam, examDates]);
  const pcts = [pk, pm, pt].map(parseFloat).filter((x) => !isNaN(x));
  const myPct = pcts.length === 3 ? pcts.reduce((a, b) => a + b, 0) / 3 : NaN;
  const examLabel = (d: string) => { const m = mocks.find((x) => x.exam_date === d); return m ? `${m.grade_level}학년 ${m.month}월` : d; };
  const fields: [string, string, (v: string) => void][] = [['국어 백분위', pk, setPk], ['수학 백분위', pm, setPm], ['탐구 백분위', pt, setPt], ['영어 등급', eg, setEg], ['한국사 등급', hg, setHg]];
  return { hasMocks: mocks.length > 0, exam, setExam, examDates, examLabel, fields, myPct };
}
