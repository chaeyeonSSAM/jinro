import { Link } from 'react-router-dom';
import { Lock, Search, NotebookPen, Info } from 'lucide-react';
import { TABS } from '../lib/tabs';
import { allowed, useAuth } from '../lib/auth';
import { useGate } from '../components/Layout';

const STEPS = [
  ['역할 선택', '학생, 학부모, 교사 중에서 골라요.'],
  ['학년도·학번·이름', '관리자가 올린 명렬과 맞으면 즉시 승인돼요.'],
  ['비밀번호와 확인 질문', '비밀번호를 잊으면 확인 질문으로 다시 설정해요.'],
  ['교사는 승인 후 이용', '관리자가 승인하면 교사 메뉴가 열려요.'],
];

export default function Home() {
  const { me, level } = useAuth();
  const gate = useGate();
  return (
    <>
      <div className="hero">
        <div className="wrap">
          <div>
            <h1>내 성적과 생기부로<br />갈 수 있는 대학을 한눈에</h1>
            <p className="lead">2028학년도부터 바뀌는 5등급제 내신 기준으로, 지난 입결과 광문고 선배들의 실제 합격 등급을 함께 보여 드려요.</p>
            <div className="acts">
              {me ? (<>
                <a className="btn w" href="#/univ" onClick={(e) => { e.preventDefault(); gate(TABS[1]); }}><Search size={20} />대학 찾기 시작</a>
                <a className="btn o" href="#/record" onClick={(e) => { e.preventDefault(); gate(TABS[2]); }}><NotebookPen size={20} />내 생기부 기록</a>
              </>) : (<>
                <Link className="btn w" to="/signup">회원가입</Link>
                <Link className="btn o" to="/login">로그인</Link>
              </>)}
            </div>
          </div>
          <CompassArt />
        </div>
      </div>
      <div className="band"><div className="wrap">
        <h2>무엇을 도와드릴까요</h2>
        <p className="mute" style={{ marginTop: 6 }}>모든 메뉴를 둘러볼 수 있어요. 들어가려면 광문고 명렬로 확인된 회원가입이 필요해요.</p>
        <div className="feat">
          {TABS.slice(1).map((t) => (
            <button key={t.path} className="ft" onClick={() => gate(t)}>
              <div className="tt"><span className="ic"><t.Icon size={24} /></span>
                {allowed(level, t.need) ? <span className="chip n">이용 가능</span>
                  : <span className="chip g"><Lock size={13} />{t.need === 'member' ? '회원' : t.need === 'teacher' ? '교사' : '관리자'}</span>}
              </div>
              <h3>{t.title}</h3><p>{t.desc}</p>
            </button>
          ))}
        </div>
      </div></div>
      {!me && <div className="band sub guide"><div className="wrap">
        <p className="guide-h"><Info size={17} />가입 안내 · 명렬 확인으로 바로 끝나요</p>
        <div className="steps">{STEPS.map(([h, d], i) => (
          <div className="step" key={h}><div className="n">{i + 1}</div><b>{h}</b><span>{d}</span></div>
        ))}</div>
      </div></div>}
    </>
  );
}

function CompassArt() {
  return (
    <svg className="compass" viewBox="0 0 400 400" aria-hidden="true">
      <circle cx="200" cy="200" r="190" fill="rgba(255,255,255,.06)" />
      <circle cx="200" cy="200" r="150" fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="2" />
      <circle cx="200" cy="200" r="118" fill="#fff" />
      <circle cx="200" cy="200" r="118" fill="none" stroke="#c9d2ee" strokeWidth="10" />
      <g stroke="#1d2f6f" strokeWidth="3" strokeLinecap="round">
        <line x1="200" y1="92" x2="200" y2="108" /><line x1="200" y1="292" x2="200" y2="308" /><line x1="92" y1="200" x2="108" y2="200" /><line x1="292" y1="200" x2="308" y2="200" />
      </g>
      <g fontWeight="800" fontSize="20" fill="#1d2f6f" textAnchor="middle">
        <text x="200" y="134">N</text><text x="200" y="282">S</text><text x="128" y="207">W</text><text x="272" y="207">E</text>
      </g>
      <g transform="rotate(32 200 200)">
        <path d="M200 112 L218 200 L182 200 Z" fill="#d62d3a" /><path d="M200 112 L200 200 L182 200 Z" fill="#a81f2b" />
        <path d="M200 288 L218 200 L182 200 Z" fill="#1d2f6f" /><path d="M200 288 L200 200 L218 200 Z" fill="#14224f" />
      </g>
      <circle cx="200" cy="200" r="11" fill="#fff" stroke="#1d2f6f" strokeWidth="4" />
      <g fontSize="15" fontWeight="700">
        <rect x="250" y="40" rx="14" width="136" height="44" fill="#fff" /><circle cx="272" cy="62" r="6" fill="#d62d3a" /><text x="286" y="67" fill="#191f28">진학지도</text>
        <rect x="10" y="300" rx="14" width="136" height="44" fill="#fff" /><circle cx="32" cy="322" r="6" fill="#1f7a55" /><text x="46" y="327" fill="#191f28">합격예측</text>
        <rect x="250" y="320" rx="14" width="146" height="44" fill="#fff" /><circle cx="272" cy="342" r="6" fill="#1d2f6f" /><text x="286" y="347" fill="#191f28">생기부분석</text>
      </g>
    </svg>
  );
}
