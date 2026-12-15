import { useState } from 'react';
import { Lock, Target } from 'lucide-react';
import { useUi } from '../lib/ui';

const KINDS = ['상향', '소신', '적정', '하향'] as const;
const CHIP: Record<string, string> = { 상향: 'j-1', 소신: 'j-2', 적정: 'j-3', 하향: 'j-4' };

export default function Strategy() {
  const [mix, setMix] = useState<Record<string, number>>({ 상향: 2, 소신: 1, 적정: 2, 하향: 1 });
  const [opts, setOpts] = useState({ min: '보통', interview: '괜찮음' });
  const { toast } = useUi();
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  const slots = KINDS.flatMap((k) => Array(mix[k]).fill(k));
  return (
    <div className="wrap" style={{ paddingBottom: 40 }}>
      <div className="page-h"><div><h1 style={{ fontSize: 32 }}>고3 원서 전략</h1><p className="mute" style={{ marginTop: 6 }}>수시 6장과 정시 3장 조합을 골라 보면 추천 대학을 묶어 드려요. 최종 결정은 꼭 담임 선생님과 상담하세요.</p></div></div>
      <div className="gate" style={{ marginBottom: 16 }}><span className="big"><Lock /></span><div><b>2학년 1학기 성적이 산출되면 열려요</b><p className="mute small" style={{ marginTop: 4 }}>지금은 화면 미리보기예요. 추천 엔진은 5단계에서 연결해요.</p></div></div>
      <div className="two">
        <div className="card"><h3>수시 6장 조합</h3><p className="mute small" style={{ marginTop: 4 }}>합이 6이 되도록 골라 주세요.</p>
          {KINDS.map((k) => <div className="stepper" key={k}><span className={`chip ${CHIP[k]}`}>{k}</span><div className="c">
            <button aria-label={`${k} 줄이기`} onClick={() => setMix({ ...mix, [k]: Math.max(0, mix[k] - 1) })}>−</button><b>{mix[k]}</b>
            <button aria-label={`${k} 늘리기`} onClick={() => setMix({ ...mix, [k]: Math.min(6, mix[k] + 1) })}>+</button></div></div>)}
          <div className="slots">{Array.from({ length: 6 }, (_, i) => slots[i] ? <div key={i} className={`slot ${CHIP[slots[i]]}`}>{slots[i]}</div> : <div key={i} className="slot" style={{ background: 'var(--sub)', color: 'var(--mute)' }}>빈 칸</div>)}</div>
          {total !== 6 && <div className="msg warn">지금 {total}장이에요. 6장을 맞춰 주세요.</div>}
        </div>
        <div className="card"><h3>나에게 맞는 조건</h3>
          <label className="f">수능 최저를 맞출 자신</label>
          <div className="seg">{['낮음', '보통', '높음'].map((v) => <button key={v} className={opts.min === v ? 'on' : ''} onClick={() => setOpts({ ...opts, min: v })}>{v}</button>)}</div>
          <label className="f">면접</label>
          <div className="seg">{['피하고 싶음', '괜찮음', '자신 있음'].map((v) => <button key={v} className={opts.interview === v ? 'on' : ''} onClick={() => setOpts({ ...opts, interview: v })}>{v}</button>)}</div>
          <button className="btn p wide" style={{ marginTop: 20 }} disabled={total !== 6} onClick={() => toast('추천 엔진은 데이터가 들어온 뒤 연결해요')}><Target size={20} />추천 받기</button>
        </div>
      </div>
    </div>
  );
}
