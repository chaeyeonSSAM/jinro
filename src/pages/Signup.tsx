import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CircleAlert, Info, ScanSearch, UserCheck } from 'lucide-react';
import { callFn } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Msg, useUi } from '../lib/ui';
import { QUESTIONS, PASSWORD_HINT, validPassword } from '../lib/questions';
import { KINDS, Kind } from './Login';

// 2026 교무실 배치도(업무분장) 기준. 학년도마다 바뀌면 여기만 고치면 됨
const DEPTS = ['교무기획부', '교과연구부', '교육과정부', '진학지도부(3학년부)', '생활상담부', '안전정보부', '1학년부', '2학년부', '교장·교감', '보건·상담', '행정실', '기타'];
const STEP_NAMES = ['역할', '본인 확인', '비밀번호', '확인 질문'];
const thisYear = () => { const d = new Date(); return d.getMonth() + 1 >= 3 ? d.getFullYear() : d.getFullYear() - 1; };

export default function Signup() {
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Kind>('student');
  const [year, setYear] = useState(thisYear());
  const [sno, setSno] = useState('');
  const [name, setName] = useState('');
  const [dept, setDept] = useState(DEPTS[0]);
  const [isHr, setIsHr] = useState(true);
  const [hrG, setHrG] = useState(2);
  const [hrC, setHrC] = useState(1);
  const [checked, setChecked] = useState<{ label: string; login_id: string; remaining?: number } | null>(null);
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [qNo, setQNo] = useState(1);
  const [answer, setAnswer] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const { applySession } = useAuth();
  const { sheet } = useUi();
  const nav = useNavigate();

  const check = async () => {
    setErr(''); setChecked(null);
    if (!/^[1-3]\d{4}$/.test(sno) || !name.trim()) return setErr('학번 5자리와 학생 이름을 입력해 주세요.');
    setBusy(true);
    try { setChecked(await callFn('signup', { check: true, role, year, student_no: sno, name })); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  const next = async () => {
    setErr('');
    if (step === 1 && role === 'teacher' && !name.trim()) return setErr('이름을 입력해 주세요.');
    if (step === 2) {
      if (!validPassword(pw)) return setErr(PASSWORD_HINT);
      if (pw !== pw2) return setErr('두 비밀번호가 달라요.');
    }
    if (step === 3) {
      if (!answer.trim()) return setErr('고른 질문의 답을 입력해 주세요.');
      setBusy(true);
      try {
        const r = await callFn('signup', {
          role, year, student_no: sno, name, password: pw, question_no: qNo, answer, dept,
          homeroom: role === 'teacher' && isHr ? `${hrG}-${hrC}` : null,
        });
        if (r.session) await applySession(r.session);
        nav('/');
        setTimeout(() => sheet(r.pending
          ? { icon: <UserCheck />, title: '승인 요청을 보냈어요', body: '관리자가 승인하면 교사 메뉴를 이용할 수 있어요.', acts: [{ label: '확인' }] }
          : { icon: <Check />, title: '가입이 끝났어요', body: `${r.label}(으)로 로그인했어요.`, acts: [{ label: '확인' }] }), 50);
      } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
      return;
    }
    setStep(step + 1);
  };

  const loginId = role === 'teacher' ? name.replace(/\s/g, '') : checked?.login_id?.replace(/-P\d$/, '') ?? '';

  return (
    <div className="wrap"><div className="auth">
      <h1>회원가입</h1>
      <div className="prog">{STEP_NAMES.map((s, i) => <i key={s} className={i <= step ? 'on' : ''} />)}</div>
      <p className="mute small">{step + 1}/4 · {STEP_NAMES[step]}</p>

      {step === 0 && (
        <div className="grid" style={{ marginTop: 18 }}>
          {KINDS.map(([k, t, I]) => (
            <button key={k} className="ft" onClick={() => { setRole(k); setChecked(null); }}
              style={{ flexDirection: 'row', alignItems: 'center', padding: 18, ...(role === k ? { borderColor: 'var(--navy)', boxShadow: 'inset 0 0 0 1px var(--navy)' } : {}) }}>
              <span className="ic"><I size={24} /></span>
              <span style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 17 }}>{t}</b>
                <span className="mute small">{k === 'student' ? '광문고 재학생' : k === 'parent' ? '자녀 한 명당 2명까지' : '관리자 승인 후 교사 메뉴 이용'}</span></span>
              {role === k && <Check color="var(--navy)" />}
            </button>
          ))}
        </div>
      )}

      {step === 1 && role === 'teacher' && (<>
        <label className="f" htmlFor="tName">이름</label>
        <input className="in" id="tName" value={name} onChange={(e) => setName(e.target.value)} placeholder="예) 김광문" />
        <label className="f" htmlFor="tDept">부서</label>
        <select className="in" id="tDept" value={dept} onChange={(e) => setDept(e.target.value)}>{DEPTS.map((d) => <option key={d}>{d}</option>)}</select>
        <label className="f">담임 여부</label>
        <div className="seg"><button type="button" className={isHr ? 'on' : ''} onClick={() => setIsHr(true)}>담임</button><button type="button" className={!isHr ? 'on' : ''} onClick={() => setIsHr(false)}>비담임</button></div>
        {isHr && <div className="row">
          <div><label className="f" htmlFor="tG">학년</label><select className="in" id="tG" value={hrG} onChange={(e) => setHrG(+e.target.value)}>{[1, 2, 3].map((g) => <option key={g}>{g}</option>)}</select></div>
          <div><label className="f" htmlFor="tC">반</label><select className="in" id="tC" value={hrC} onChange={(e) => setHrC(+e.target.value)}>{Array.from({ length: 15 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></div>
        </div>}
        <p className="hint">같은 이름의 교사가 이미 있으면 관리자에게 문의해 주세요.</p>
      </>)}

      {step === 1 && role !== 'teacher' && (<>
        <p className="mute" style={{ marginTop: 14 }}>이름은 {role === 'parent' ? '자녀(학생)의 ' : ''}학생 이름으로 입력해요. 관리자가 올린 명렬과 비교해요.</p>
        <div className="row">
          <div><label className="f" htmlFor="sY">학년도</label><select className="in" id="sY" value={year} onChange={(e) => { setYear(+e.target.value); setChecked(null); }}>{[thisYear() + 1, thisYear(), thisYear() - 1].map((y) => <option key={y}>{y}</option>)}</select></div>
          <div><label className="f" htmlFor="sN">학번</label><input className="in" id="sN" value={sno} onChange={(e) => { setSno(e.target.value.replace(/\D/g, '')); setChecked(null); }} inputMode="numeric" maxLength={5} placeholder="21101" /></div>
        </div>
        <label className="f" htmlFor="sName">학생 이름</label>
        <input className="in" id="sName" value={name} onChange={(e) => { setName(e.target.value); setChecked(null); }} />
        <p className="hint">학번은 학년 1자리 + 반 2자리 + 번호 2자리예요. 예) 2학년 11반 1번 = 21101</p>
        {checked && <Msg kind="ok"><Check size={20} /><span>명렬과 일치해요. 가입 즉시 승인돼요. 표시 이름: <b>{checked.label}</b>{checked.remaining !== undefined && ` · 남은 학부모 자리 ${checked.remaining}개`}</span></Msg>}
        <button className="btn s wide" style={{ marginTop: 16 }} onClick={check} disabled={busy}><ScanSearch size={20} />명렬 확인</button>
      </>)}

      {step === 2 && (<>
        <Msg kind="info"><Info size={20} /><span>{role === 'teacher' ? <>로그인은 이름 <b>{loginId}</b>와 비밀번호로 해요.</> : <>아이디는 <b>{loginId}</b>{role === 'parent' && ' (로그인할 때 학부모를 선택)'}예요. 학년이 바뀌어 새 학번이 생겨도 예전 아이디로 계속 로그인돼요.</>}</span></Msg>
        <label className="f" htmlFor="pw1">비밀번호</label>
        <input className="in" id="pw1" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder={PASSWORD_HINT} />
        <label className="f" htmlFor="pw2">비밀번호 확인</label>
        <input className="in" id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
      </>)}

      {step === 3 && (<>
        <p className="mute" style={{ marginTop: 14 }}>비밀번호를 잊었을 때 물어볼 질문 하나를 골라 답해 주세요. 개인정보와 관계없는 질문만 있어요. 띄어쓰기와 대소문자는 구분하지 않아요.</p>
        <label className="f" htmlFor="qNo">확인 질문</label>
        <select className="in" id="qNo" value={qNo} onChange={(e) => setQNo(Number(e.target.value))}>
          {QUESTIONS.map((q, i) => <option key={q} value={i + 1}>{q}</option>)}
        </select>
        <label className="f" htmlFor="qAns">답</label>
        <input className="in" id="qAns" value={answer} onChange={(e) => setAnswer(e.target.value)} autoComplete="off" placeholder="나만 아는 답으로 적어 주세요" />
        <p className="hint">답은 암호화해서 저장해서 관리자도 볼 수 없어요. 꼭 기억해 두세요.</p>
      </>)}

      {err && <Msg kind="no"><CircleAlert size={20} />{err}</Msg>}
      <button className="btn p wide" style={{ marginTop: step === 1 && role !== 'teacher' ? 10 : 22 }} onClick={next}
        disabled={busy || (step === 1 && role !== 'teacher' && !checked)}>{step === 3 ? (busy ? '가입 중' : '가입 완료') : '다음'}</button>
      <div className="links">
        {step > 0 && <a href="#/signup" onClick={(e) => { e.preventDefault(); setErr(''); setStep(step - 1); }}>이전 단계</a>}
        <Link to="/login">이미 계정이 있어요</Link>
      </div>
    </div></div>
  );
}
