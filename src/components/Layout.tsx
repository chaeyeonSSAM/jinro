import { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Lock, LogIn, LogOut, ShieldCheck, UserCheck, UserCog } from 'lucide-react';
import { TABS, Tab } from '../lib/tabs';
import { allowed, label, useAuth } from '../lib/auth';
import { useUi } from '../lib/ui';
import { configured } from '../lib/supabase';

/** 권한이 없는 메뉴를 누르면 이동 대신 안내 시트를 띄움 */
export function useGate() {
  const { level } = useAuth();
  const { sheet } = useUi();
  const nav = useNavigate();
  return (t: Tab) => {
    if (allowed(level, t.need)) { nav(t.path); return; }
    if (level === 'guest') {
      sheet({ icon: <Lock />, title: '회원가입이 필요해요', body: `${t.title} 메뉴는 광문고 학생, 학부모, 교사만 이용할 수 있어요. 명렬 확인으로 바로 가입돼요.`,
        acts: [{ label: '로그인', kind: 'g', onClick: () => nav('/login') }, { label: '회원가입', onClick: () => nav('/signup') }] });
    } else if (level === 'pending') {
      sheet({ icon: <UserCheck />, title: '관리자 승인이 필요해요', body: '교사 권한은 관리자가 승인하면 열려요. 승인 뒤 새로고침하면 바로 쓸 수 있어요.', acts: [{ label: '확인' }] });
    } else {
      sheet({ icon: <ShieldCheck />, title: '권한이 필요한 메뉴예요', body: t.need === 'admin' ? '관리자만 들어갈 수 있어요.' : '승인된 교사만 들어갈 수 있어요.', acts: [{ label: '확인' }] });
    }
  };
}

export function Guard({ need, children }: { need: Tab['need']; children: ReactNode }) {
  const { level, loading } = useAuth();
  if (loading) return <div className="center"><div className="spin" /></div>;
  if (!allowed(level, need)) {
    return (
      <div className="wrap"><div className="auth">
        <div className="gate"><span className="big"><Lock /></span><div>
          <b>{level === 'guest' ? '로그인이 필요해요' : level === 'pending' ? '관리자 승인을 기다리고 있어요' : '권한이 없는 메뉴예요'}</b>
          <p className="mute small" style={{ marginTop: 4 }}>{level === 'guest' ? '광문고 명렬로 확인된 회원만 이용할 수 있어요.' : '필요하면 관리자에게 문의해 주세요.'}</p>
          {level === 'guest' && <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><Link className="btn g sm" to="/login">로그인</Link><Link className="btn p sm" to="/signup">회원가입</Link></div>}
        </div></div>
      </div></div>
    );
  }
  return <>{children}</>;
}

export function Layout({ children }: { children: ReactNode }) {
  const { me, level, signOut } = useAuth();
  const { toast } = useUi();
  const gate = useGate();
  const loc = useLocation();
  const nav = useNavigate();
  const visible = TABS.filter((t) => (t.need !== 'admin' || level === 'admin') && (t.need !== 'teacher' || level !== 'member'));
  const bottom = TABS.filter((t) => (t.need !== 'teacher' || allowed(level, 'teacher')) && (t.need !== 'admin' || level === 'admin')).slice(0, 5);
  const on = (p: string) => (p === '/' ? loc.pathname === '/' : loc.pathname.startsWith(p));
  const click = (t: Tab) => (e: React.MouseEvent) => { e.preventDefault(); gate(t); };

  return (
    <>
      {!configured && <div className="setup"><div className="wrap">Supabase 연결 정보가 없어 화면 미리보기로만 동작해요. README의 설정 순서를 따라 .env를 만들어 주세요.</div></div>}
      <header>
        <div className="wrap top">
          <Link className="brand" to="/"><span className="mark"><Compass size={20} /></span><span>광문<b>진로나침반</b></span></Link>
          <nav className="tabs" aria-label="주 메뉴">
            {visible.map((t) => (
              <a key={t.path} href={`#${t.path}`} className={on(t.path) ? 'on' : ''} onClick={click(t)}>
                <t.Icon size={20} strokeWidth={1.9} />{t.title}{!allowed(level, t.need) && <Lock className="lk" size={14} />}
              </a>
            ))}
          </nav>
          <div className="right">
            <span className="dev">Developed by <b>chaeyeon.K</b></span>
            {me ? (
              <div className="who"><Link to="/account" className="who-link" title="내 정보 수정">{label(me)}</Link>
                <Link className="icon-btn" to="/account" title="내 정보 수정" aria-label="내 정보 수정" style={{ width: 32, height: 32 }}><UserCog size={17} /></Link>
                <button className="icon-btn" title="로그아웃" aria-label="로그아웃" style={{ width: 32, height: 32 }}
                  onClick={async () => { await signOut(); toast('로그아웃했어요'); nav('/'); }}><LogOut size={17} /></button>
              </div>
            ) : (
              <Link className="btn p sm" to="/login"><LogIn size={17} />로그인</Link>
            )}
          </div>
        </div>
        <div className="devbar">Developed by <b style={{ color: 'var(--navy)' }}>chaeyeon.K</b></div>
      </header>
      <main>{children}</main>
      <footer><div className="wrap">광문고등학교 진로진학 지원 서비스 · 추천 결과는 참고용이며 원서 결정은 담임 상담을 거쳐 주세요.</div></footer>
      <nav className="bnav" aria-label="하단 메뉴">
        {bottom.map((t) => (
          <a key={t.path} href={`#${t.path}`} className={on(t.path) ? 'on' : ''} onClick={click(t)}><t.Icon size={22} strokeWidth={1.9} />{t.short}</a>
        ))}
      </nav>
    </>
  );
}
