import { useEffect, useMemo, useState } from 'react';
import { Search, X, ChevronRight } from 'lucide-react';
import GradeView from '../components/GradeView';
import { f2 } from '../lib/grade';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

type E = { student_id: string; student_no: string; grade: number; class_no: number; number: number; students: { name: string } };
const thisYear = () => { const d = new Date(); return d.getMonth() + 1 >= 3 ? d.getFullYear() : d.getFullYear() - 1; };

export default function Students() {
  const { me } = useAuth();
  const myHr = me?.homeroom?.split('-').map(Number);
  const [grade, setGrade] = useState(myHr?.[0] ?? 2);
  const [cls, setCls] = useState(myHr?.[1] ?? 1);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<E[] | null>(null);
  const [avg, setAvg] = useState<Map<string, { avg_core: number | null; avg_all: number | null }>>(new Map());
  const [open, setOpen] = useState<E | null>(null);

  useEffect(() => {
    setRows(null);
    supabase.from('enrollments').select('student_id, student_no, grade, class_no, number, students(name)')
      .eq('school_year', thisYear()).eq('grade', grade).eq('status', 'active').order('class_no').order('number')
      .then(async ({ data }) => {
        const list = (data as unknown as E[]) ?? []; setRows(list);
        const ids = list.map((r) => r.student_id); const m = new Map();
        for (let i = 0; i < ids.length; i += 200) {
          const { data: a } = await supabase.from('grade_total_avg').select('student_id, avg_core, avg_all').in('student_id', ids.slice(i, i + 200));
          (a ?? []).forEach((x: any) => m.set(x.student_id, x));
        }
        setAvg(m);
      });
  }, [grade]);

  const classes = useMemo(() => {
    const m = new Map<number, number>();
    rows?.forEach((r) => m.set(r.class_no, (m.get(r.class_no) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [rows]);
  const list = (rows ?? []).filter((r) => (q ? r.students.name.includes(q) || r.student_no.includes(q) : r.class_no === cls));

  return (
    <div className="wrap" style={{ paddingBottom: 40 }}>
      <div className="page-h">
        <div><h1 style={{ fontSize: 32 }}>학생 조회</h1><p className="mute" style={{ marginTop: 6 }}>{thisYear()}학년도 명렬 기준으로 반별로 묶어서 보여 드려요. 담임반이 아니어도 모든 학생을 볼 수 있고, 성적 보기를 누르면 내신·모의고사를 볼 수 있어요.</p></div>
        <div className="sbox" style={{ flex: '0 1 320px' }}><Search size={20} /><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${grade}학년 전체에서 이름·학번 검색`} /></div>
      </div>
      <div className="seg" style={{ maxWidth: 360, marginBottom: 16 }}>{[1, 2, 3].map((g) => <button key={g} className={grade === g ? 'on' : ''} onClick={() => { setGrade(g); setQ(''); }}>{g}학년</button>)}</div>
      {!rows ? <div className="center"><div className="spin" /></div> : !rows.length ? (
        <p className="mute">아직 {thisYear()}학년도 {grade}학년 명렬이 없어요. 관리자 메뉴에서 명렬을 올려 주세요.</p>
      ) : (<>
        <div className="cls">{classes.map(([c, n]) => {
          const mine = myHr?.[0] === grade && myHr?.[1] === c;
          return <button key={c} className={mine ? 'mine' : ''} style={cls === c && !q ? { background: 'var(--navy-t)' } : undefined} onClick={() => { setCls(c); setQ(''); }}>
            <span className="mute small">{grade}학년</span><b>{c}반</b><span className="small mute">{n}명{mine ? ' · 내 담임반' : ''}</span></button>;
        })}</div>
        <div className="card" style={{ marginTop: 16 }}>
          <h3>{q ? `"${q}" 검색 결과 ${list.length}명` : `${grade}학년 ${cls}반`}</h3>
          <div className="scroll" style={{ marginTop: 10 }}><table className="stack"><thead><tr><th>학번</th><th>이름</th><th className="n">국영수사과</th><th className="n">전 과목</th><th></th></tr></thead>
            <tbody>{list.map((r) => { const a = avg.get(r.student_id); return <tr key={r.student_no}><td>{r.student_no}</td><td><b>{r.students.name}</b></td>
              <td className="n">{a?.avg_core != null ? f2(Number(a.avg_core)) : <span className="mute">-</span>}</td><td className="n">{a?.avg_all != null ? f2(Number(a.avg_all)) : <span className="mute">-</span>}</td>
              <td><button className="more" onClick={() => setOpen(r)}>성적 보기<ChevronRight size={14} /></button></td></tr>; })}</tbody></table></div>
        </div>
      </>)}
      <div className={`drawer wide ${open ? 'on' : ''}`} role="dialog" aria-label="학생 성적">
        {open && (<>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="chip n">{open.student_no}</span><button className="icon-btn" aria-label="닫기" onClick={() => setOpen(null)}><X /></button></div>
          <h2 style={{ margin: '12px 0 16px' }}>{open.students.name}</h2>
          <GradeView studentId={open.student_id} />
        </>)}
      </div>
    </div>
  );
}
