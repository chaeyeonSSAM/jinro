import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Users, School, CircleAlert } from 'lucide-react';
import { callFn, supabase } from '../lib/supabase';
import { label, useAuth } from '../lib/auth';
import { Msg, useUi } from '../lib/ui';

export type Kind = 'student' | 'parent' | 'teacher';
export const KINDS: [Kind, string, typeof User][] = [['student', '학생', User], ['parent', '학부모', Users], ['teacher', '교사', School]];

export function IdFields({ kind, id, setId, slot, setSlot }: { kind: Kind; id: string; setId: (v: string) => void; slot: number; setSlot: (n: number) => void }) {
  return kind === 'teacher' ? (<>
    <label className="f" htmlFor="lgId">이름</label>
    <input className="in" id="lgId" value={id} onChange={(e) => setId(e.target.value)} placeholder="예) 김채연" autoComplete="username" />
  </>) : (<>
    <label className="f" htmlFor="lgId">아이디 (학년도 2자리 + 학번)</label>
    <input className="in" id="lgId" value={id} onChange={(e) => setId(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={7} placeholder="예) 2621101" autoComplete="username" />
    <p className="hint">작년 학번 아이디로도 로그인할 수 있어요.</p>
    {kind === 'parent' && (<>
      <label className="f">학부모 구분</label>
      <div className="seg">{[1, 2].map((n) => <button type="button" key={n} className={slot === n ? 'on' : ''} onClick={() => setSlot(n)}>학부모{n}</button>)}</div>
    </>)}
  </>);
}

export default function Login() {
  const [kind, setKind] = useState<Kind>('student');
  const [id, setId] = useState('');
  const [slot, setSlot] = useState(1);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { applySession } = useAuth();
  const { toast } = useUi();
  const nav = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (kind !== 'teacher' && !/^\d{7}$/.test(id)) return setErr('아이디는 학년도 2자리와 학번 5자리, 7자리 숫자예요.');
    if (!id || !pw) return setErr('아이디와 비밀번호를 입력해 주세요.');
    setBusy(true);
    try {
      const r = await callFn('login', { kind, id, slot, password: pw });
      await applySession(r.session);
      const { data } = await supabase.rpc('me');
      toast(`${label(data)} 님, 반가워요`);
      nav('/');
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  return (
    <div className="wrap"><div className="auth">
      <h1>로그인</h1>
      <p className="mute" style={{ marginTop: 8 }}>학생과 학부모는 학년도와 학번을 붙인 아이디로, 교사는 이름으로 로그인해요.</p>
      <div className="seg" style={{ marginTop: 22 }}>
        {KINDS.map(([k, t, I]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setErr(''); }}><I size={18} />{t}</button>)}
      </div>
      <form onSubmit={submit}>
        <IdFields kind={kind} id={id} setId={setId} slot={slot} setSlot={setSlot} />
        <label className="f" htmlFor="lgPw">비밀번호</label>
        <input className="in" id="lgPw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
        <button className="btn p wide" style={{ marginTop: 20 }} disabled={busy}>{busy ? '확인 중' : '로그인'}</button>
      </form>
      <div className="links"><Link to="/reset">비밀번호 재설정</Link><Link to="/signup">회원가입</Link></div>
    </div></div>
  );
}
