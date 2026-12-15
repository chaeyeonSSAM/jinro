import { JUDGE, to5, f2 } from '../../lib/grade';

const XS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7];
export default function Rules() {
  return (<>
    <div className="card">
      <h3>판정 기준</h3>
      <p className="mute" style={{ marginTop: 6 }}>(내 등급 − 70%컷) ÷ 70%컷, 곧 컷 대비 몇 % 차이인지로 판정해요. 같은 0.2등급 차이라도 컷이 높은 대학일수록 더 크게 봐요. 3단계에서 이 값을 화면에서 바꿀 수 있게 연결해요.</p>
      <div className="list" style={{ marginTop: 8 }}>{JUDGE.map((j, i) => (
        <div className="li" key={j.k}><span className={`chip j-${i}`} style={{ minWidth: 76, justifyContent: 'center' }}>{j.k}</span>
          <span className="meta mute small">{i === JUDGE.length - 1 ? '그 외' : `컷보다 ${j.min >= 0 ? `${Math.round(j.min * 100)}% 초과 낮음` : j.min > -0.001 ? '같거나 낮음' : `최대 ${Math.round(-j.min * 100)}% 높음`}`}</span></div>
      ))}</div>
    </div>
    <div className="card" style={{ marginTop: 14 }}>
      <h3>9등급 → 5등급 단순 환산</h3>
      <p className="mute" style={{ marginTop: 6 }}>9등급 중앙 누적 비율(2, 7.5, 17, 31.5, 50, 68.5, 83, 92.5, 98%)로 백분위를 구해 5등급 중앙 비율(5, 22, 50, 78, 95%)에 보간해요.</p>
      <div className="scroll" style={{ marginTop: 12 }}><table><thead><tr><th>9등급</th>{XS.map((x) => <th key={x} className="n">{x}</th>)}</tr></thead>
        <tbody><tr><td><b>5등급</b></td>{XS.map((x) => <td key={x} className="n">{f2(to5(x))}</td>)}</tr></tbody></table></div>
    </div>
  </>);
}
