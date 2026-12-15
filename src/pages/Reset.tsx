import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleAlert } from 'lucide-react';
import { callFn } from '../lib/supabase';
import { Msg, useUi } from '../lib/ui';
import { QUESTIONS, PASSWORD_HINT, validPassword } from '../lib/questions';
import { IdFields, KINDS, Kind } from './Login';

export default function Reset() {
  const [kind, setKind] = useState<Kind>('student');
  const [id, setId] = useState(''); const [slot, setSlot] = useState(1);
  const [qs, setQs] = useState<number[] | null>(null);
  const [ans, setAns] = useState(['', '', '']);
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const { toast } = useUi();
  const nav = useNavigate();

  const getQs = async () => {
    setErr('');
    if (!id.trim()) return setErr('아이디를 입력해 주세요.');
    setBusy(true);
    try { setQs((await callFn('reset-password', { step: 'questions', kind, id, slot })).questions); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  const verify = async () => {
    setErr('');
    if (ans.some((a) => !a.trim())) return setErr('세 질문에 모두 답해 주세요.');
    if (!validPassword(pw)) return setErr(PASSWORD_HINT);
    if (pw !== pw2) return setErr('두 비밀번호가 달라요.');
    setBusy(true);
    try {
      await callFn('reset-password', { step: 'verify', kind, id, slot, questions: qs, answers: ans, newPassword: pw });
      toast('비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.'); nav('/login');
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  return (
    <div className="wrap"><div className="auth">
      <h1>비밀번호 재설정</h1>
      <p className="mute" style={{ marginTop: 8 }}>가입할 때 답한 확인 질문 중 3개에 모두 맞게 답하면 새 비밀번호를 정할 수 있어요.</p>
      {!qs ? (<>
        <div className="seg" style={{ marginTop: 22 }}>{KINDS.map(([k, t, I]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}><I size={18} />{t}</button>)}</div>
        <IdFields kind={kind} id={id} setId={setId} slot={slot} setSlot={setSlot} />
        {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
        <button className="btn p wide" style={{ marginTop: 20 }} onClick={getQs} disabled={busy}>다음</button>
      </>) : (<>
        <div className="qgrid" style={{ marginTop: 16 }}>{qs.map((n, i) => (
          <div className="q" key={n}><label htmlFor={`ra${i}`}>{QUESTIONS[n - 1]}</label>
            <input className="in" id={`ra${i}`} value={ans[i]} onChange={(e) => setAns(ans.map((a, j) => (j === i ? e.target.value : a)))} /></div>
        ))}</div>
        <label className="f" htmlFor="np">새 비밀번호</label>
        <input className="in" id="np" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder={PASSWORD_HINT} />
        <label className="f" htmlFor="np2">새 비밀번호 확인</label>
        <input className="in" id="np2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
        <p className="hint">5번 틀리면 30분 동안 잠겨요. 그때는 담임 선생님이나 관리자에게 초기화를 요청하세요.</p>
        {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
        <button className="btn p wide" style={{ marginTop: 20 }} onClick={verify} disabled={busy}>변경하기</button>
      </>)}
      <div className="links"><Link to="/login">로그인으로</Link></div>
    </div></div>
  );
}
