import { useEffect, useState } from 'react';
import { Plus, ScanSearch, Calendar } from 'lucide-react';
import { supabase, configured } from '../lib/supabase';
import { useAuth, allowed } from '../lib/auth';
import { useUi } from '../lib/ui';

type Ent = { id?: string; grade: number; area: string; activity: string; note: string };
const AREAS = ['자율·자치', '동아리', '진로', '세특'];

export default function Record() {
  const { me, level } = useAuth();
  const { sheet, toast, close } = useUi();
  const [ents, setEnts] = useState<Ent[]>([]);
  const isOwner = me?.role === 'student' || me?.role === 'parent';

  const load = () => { if (configured && me?.student_id) supabase.from('record_entries').select('id, grade, area, activity, note').eq('student_id', me.student_id).order('created_at').then(({ data }) => setEnts((data as Ent[]) ?? [])); };
  useEffect(load, [me?.student_id]);

  const add = () => sheet({ title: '활동 기록하기', content: <EntryForm onCancel={close} onSave={async (e) => {
    const { error } = await supabase.from('record_entries').insert({ student_id: me!.student_id, ...e, written_by: me!.id });
    if (error) { toast('저장하지 못했어요'); return; }
    close(); toast('기록했어요'); load();
  }} /> });

  return (
    <div className="wrap" style={{ paddingBottom: 40 }}>
      <div className="page-h">
        <div><h1 style={{ fontSize: 32 }}>생기부 관리</h1><p className="mute" style={{ marginTop: 6 }}>창체 활동을 내가 몇 학년, 어느 영역에, 무엇을 적었는지 학년별로 남겨요.</p></div>
        {isOwner && <button className="btn p" onClick={add}><Plus size={20} />활동 기록하기</button>}
      </div>
      {isOwner ? (
        <div className="tl">{[1, 2, 3].map((g) => {
          const L = ents.filter((x) => x.grade === g);
          return <div className="col" key={g}><h3>{g}학년<span className="chip g">{L.length}건</span></h3>
            {L.length ? L.map((x) => <div className="ent" key={x.id}><div className="h"><span className={`chip ${x.area === '진로' ? 'r' : 'n'}`}>{x.area}</span><b>{x.activity}</b></div><p className="mute">{x.note}</p></div>)
              : <div className="ent mute" style={{ textAlign: 'center' }}>아직 기록이 없어요</div>}</div>;
        })}</div>
      ) : <p className="mute">교사는 학생 조회에서 학생을 골라 기록을 볼 수 있게 4단계에서 연결해요.</p>}
      <div className="card" style={{ marginTop: 16 }}>
        {allowed(level, 'teacher') ? (<>
          <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><ScanSearch color="var(--navy)" />생활기록부 PDF 분석 (교사)</h3>
          <p className="mute" style={{ marginTop: 6 }}>PDF를 올리면 영역별 핵심 역량, 전공 연계도, 학년별 성장 흐름, 보완점을 정리해요. 학교 개인정보 검토가 끝나면 4단계에서 열어요.</p>
        </>) : (<>
          <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Calendar color="var(--navy)" />교육계획서 활동에서 고르기</h3>
          <p className="mute" style={{ marginTop: 6 }}>관리자가 창의적체험활동 연간계획표를 올리면 활동 이름을 목록에서 고를 수 있게 바뀌어요.</p>
        </>)}
      </div>
    </div>
  );
}

function EntryForm({ onSave, onCancel }: { onSave: (e: Ent) => void; onCancel: () => void }) {
  const [g, setG] = useState(1);
  const [area, setArea] = useState(AREAS[0]);
  const [act, setAct] = useState('');
  const [note, setNote] = useState('');
  return (
    <div>
      <label className="f">학년</label>
      <div className="seg">{[1, 2, 3].map((n) => <button key={n} className={g === n ? 'on' : ''} onClick={() => setG(n)}>{n}</button>)}</div>
      <label className="f" htmlFor="eArea">영역</label>
      <select className="in" id="eArea" value={area} onChange={(e) => setArea(e.target.value)}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
      <label className="f" htmlFor="eAct">활동 이름</label>
      <input className="in" id="eAct" value={act} placeholder="예) 전공 탐색 주간" onChange={(e) => setAct(e.target.value)} />
      <label className="f" htmlFor="eNote">내가 한 일과 배운 점</label>
      <textarea className="in" id="eNote" value={note} style={{ height: 100, padding: '12px 16px' }} onChange={(e) => setNote(e.target.value)} />
      <div className="acts">
        <button className="btn g" onClick={onCancel}>취소</button>
        <button className="btn p" disabled={!act.trim()} onClick={() => onSave({ grade: g, area, activity: act.trim(), note: note.trim() })}>저장</button>
      </div>
    </div>
  );
}
