import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleAlert, LockKeyhole, Info as InfoIcon } from 'lucide-react';
import { callFn } from '../lib/supabase';
import { useAuth, label } from '../lib/auth';
import { Msg, useUi } from '../lib/ui';
import { QUESTIONS, PASSWORD_HINT, validPassword, DEPTS } from '../lib/questions';

type Info = { year: number; role: string; dept: string | null; homerooms: { school_year: number; homeroom: string }[]; question_no: number | null };
type Hr = { on: boolean; g: number; c: number };

const toHr = (v?: string): Hr => {
  if (!v) return { on: false, g: 1, c: 1 };
  const [g, c] = v.split('-').map(Number);
  return { on: true, g, c };
};

/** 학년도별 담임 입력 한 줄 */
function HrRow({ year, note, v, set }: { year: number; note: string; v: Hr; set: (h: Hr) => void }) {
  return (
    <div style={{ marginTop: 14 }}>
      <label className="f">{year}학년도 <span className="mute small">{note}</span></label>
      <div className="seg">
        <button type="button" className={v.on ? 'on' : ''} onClick={() => set({ ...v, on: true })}>담임</button>
        <button type="button" className={!v.on ? 'on' : ''} onClick={() => set({ ...v, on: false })}>비담임</button>
      </div>
      {v.on && <div className="row">
        <div><select className="in" aria-label={`${year} 학년`} value={v.g} onChange={(e) => set({ ...v, g: +e.target.value })}>{[1, 2, 3].map((g) => <option key={g} value={g}>{g}학년</option>)}</select></div>
        <div><select className="in" aria-label={`${year} 반`} value={v.c} onChange={(e) => set({ ...v, c: +e.target.value })}>{Array.from({ length: Math.max(15, v.c) }, (_, i) => <option key={i} value={i + 1}>{i + 1}반</option>)}</select></div>
      </div>}
    </div>
  );
}

export default function Account() {
  const { me, refresh } = useAuth();
  const { toast } = useUi();
  const nav = useNavigate();
  const [cur, setCur] = useState('');
  const [info, setInfo] = useState<Info | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  // 수정 값
  const [dept, setDept] = useState('');
  const [hrNow, setHrNow] = useState<Hr>(toHr());
  const [hrNext, setHrNext] = useState<Hr>(toHr());
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [qOn, setQOn] = useState(false); const [qNo, setQNo] = useState(1); const [ans, setAns] = useState('');

  const unlock = async () => {
    setErr('');
    if (!cur) return setErr('현재 비밀번호를 입력해 주세요.');
    setBusy(true);
    try {
      const r: Info = await callFn('account', { action: 'verify', current_password: cur });
      setInfo(r);
      setDept(r.dept ?? '');
      setHrNow(toHr(r.homerooms.find((h) => h.school_year === r.year)?.homeroom));
      setHrNext(toHr(r.homerooms.find((h) => h.school_year === r.year + 1)?.homeroom));
      setQNo(r.question_no ?? 1);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  const save = async () => {
    if (!info) return;
    setErr('');
    if (pw || pw2) {
      if (!validPassword(pw)) return setErr(PASSWORD_HINT);
      if (pw !== pw2) return setErr('새 비밀번호 두 칸이 달라요.');
    }
    if (qOn && !ans.trim()) return setErr('확인 질문의 답을 입력해 주세요.');
    const body: Record<string, unknown> = { action: 'update', current_password: cur };
    if (info.role === 'teacher') {
      body.dept = dept;
      body.homerooms = [
        { school_year: info.year, homeroom: hrNow.on ? `${hrNow.g}-${hrNow.c}` : null },
        { school_year: info.year + 1, homeroom: hrNext.on ? `${hrNext.g}-${hrNext.c}` : null },
      ];
    }
    if (pw) body.new_password = pw;
    if (qOn) { body.question_no = qNo; body.answer = ans; }
    setBusy(true);
    try {
      const r = await callFn('account', body);
      await refresh();
      if (pw) setCur(pw);
      setPw(''); setPw2(''); setAns(''); setQOn(false);
      if (pw || qOn) setInfo({ ...info, question_no: qOn ? qNo : info.question_no });
      toast(r.changes.length ? `${r.changes.join(', ')}을(를) 바꿨어요` : '바뀐 내용이 없어요');
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  if (!me) return null;
  const isT = me.role === 'teacher';
  const deptOpts = dept && !DEPTS.includes(dept) ? [dept, ...DEPTS] : DEPTS;

  return (
    <div className="wrap"><div className="auth">
      <h1>내 정보 수정</h1>
      <p className="mute" style={{ marginTop: 8 }}>{label(me)} · 보안을 위해 현재 비밀번호를 다시 확인한 뒤 바꿀 수 있어요.</p>

      {!info ? (<>
        <label className="f" htmlFor="cur">현재 비밀번호</label>
        <input className="in" id="cur" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password"
          onKeyDown={(e) => { if (e.key === 'Enter') unlock(); }} />
        {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
        <button className="btn p wide" style={{ marginTop: 20 }} onClick={unlock} disabled={busy}><LockKeyhole size={18} />확인</button>
      </>) : (<>
        {isT && (<>
          <h3 style={{ marginTop: 26 }}>부서 · 담임</h3>
          <label className="f" htmlFor="dept">부서</label>
          <select className="in" id="dept" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">선택</option>
            {deptOpts.map((d) => <option key={d}>{d}</option>)}
          </select>
          <HrRow year={info.year} note="(지금 적용)" v={hrNow} set={setHrNow} />
          <HrRow year={info.year + 1} note="(새 학년도 3월 1일부터 적용)" v={hrNext} set={setHrNext} />
          <Msg kind="info"><InfoIcon size={20} /><span>새 학년도 반을 미리 넣어 두면 2월까지는 지금 반이 그대로 보이고, 3월 1일에 자동으로 바뀌어요. 담임 반 학생 목록도 그때 함께 바뀌어요.</span></Msg>
        </>)}

        <h3 style={{ marginTop: 26 }}>비밀번호 변경 <span className="mute small">(바꿀 때만 입력)</span></h3>
        <label className="f" htmlFor="np">새 비밀번호</label>
        <input className="in" id="np" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder={PASSWORD_HINT} />
        <label className="f" htmlFor="np2">새 비밀번호 확인</label>
        <input className="in" id="np2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />

        <h3 style={{ marginTop: 26 }}>확인 질문</h3>
        <p className="mute small">지금 질문: {info.question_no ? QUESTIONS[info.question_no - 1] : '없음'}</p>
        <div className="seg" style={{ marginTop: 10 }}>
          <button type="button" className={!qOn ? 'on' : ''} onClick={() => setQOn(false)}>그대로</button>
          <button type="button" className={qOn ? 'on' : ''} onClick={() => setQOn(true)}>바꾸기</button>
        </div>
        {qOn && (<>
          <label className="f" htmlFor="qNo">확인 질문</label>
          <select className="in" id="qNo" value={qNo} onChange={(e) => setQNo(Number(e.target.value))}>
            {QUESTIONS.map((q, i) => <option key={q} value={i + 1}>{q}</option>)}
          </select>
          <label className="f" htmlFor="qa">답</label>
          <input className="in" id="qa" value={ans} onChange={(e) => setAns(e.target.value)} autoComplete="off" />
          <p className="hint">띄어쓰기와 대소문자는 구분하지 않아요.</p>
        </>)}

        {!isT && <p className="hint" style={{ marginTop: 18 }}>이름과 학번은 명렬표 기준이라 직접 바꿀 수 없어요. 틀렸다면 담임 선생님께 알려 주세요.</p>}
        {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
        <button className="btn p wide" style={{ marginTop: 20 }} onClick={save} disabled={busy}>저장</button>
        <button className="btn g wide" style={{ marginTop: 8 }} onClick={() => nav(-1)}>닫기</button>
      </>)}
    </div></div>
  );
}
