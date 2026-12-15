import { useEffect, useState } from 'react';
import { Database, Info } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/ui';

type DS = { id: string; kind: string; school_year: number; grade_system: number | null; source: string | null; row_count: number | null; is_active: boolean; created_at: string };
const KIND: Record<string, string> = { susi_result: '수시 입결', jeongsi_result: '정시 입결', school_outcome: '광문고 합격 결과', admission_rule: '전형 규칙', curriculum: '교육과정', activity_plan: '창체 계획' };

/** 대입 데이터 현황: 지금 사이트가 쓰는 입결 묶음(학년도별)과 켜고 끄기 */
export default function DataUpload() {
  const [list, setList] = useState<DS[]>([]);
  const [stat, setStat] = useState<{ rules: number; univ: number; jungsi: number } | null>(null);
  const { toast } = useUi();
  const load = () => supabase.from('datasets').select('*').order('school_year', { ascending: false }).then(({ data }) => setList((data as DS[]) ?? []));
  useEffect(() => {
    load();
    Promise.all([
      supabase.from('track_rules').select('id', { count: 'exact', head: true }),
      supabase.from('universities').select('id', { count: 'exact', head: true }),
      supabase.from('univ_rows').select('id', { count: 'exact', head: true }).eq('type', '정시'),
    ]).then(([a, b, c]) => setStat({ rules: a.count ?? 0, univ: b.count ?? 0, jungsi: c.count ?? 0 }));
  }, []);
  const toggle = async (d: DS) => {
    if (!confirm(`${d.school_year}학년도 ${KIND[d.kind] ?? d.kind}을(를) ${d.is_active ? '끌까요? 끄면 학생 화면에서 사라져요.' : '켤까요?'}`)) return;
    const { error } = await supabase.from('datasets').update({ is_active: !d.is_active }).eq('id', d.id);
    if (error) toast('바꾸지 못했어요'); else { toast(d.is_active ? '껐어요' : '켰어요'); load(); }
  };
  return (<>
    <div className="card">
      <h3><Database size={20} />대입 데이터 현황</h3>
      <p className="mute" style={{ marginTop: 6 }}>대학·학과 찾기와 원서 전략이 쓰는 입결 묶음이에요. 같은 전형의 입결이 여러 학년도 있으면 표에는 가장 최근 학년도가 나오고, 더보기에서 이전 학년도와 비교해요.</p>
      {stat && <div className="kpis" style={{ marginTop: 12 }}>
        <div className="kpi"><span>대학</span><b>{stat.univ}</b><em>곳</em></div>
        <div className="kpi"><span>전형 규칙(모집요강)</span><b>{stat.rules}</b><em>줄</em></div>
        <div className="kpi"><span>정시 입결</span><b>{stat.jungsi.toLocaleString()}</b><em>건</em></div>
      </div>}
      <div className="tbl scroll" style={{ marginTop: 12 }}><table className="stack">
        <thead><tr><th>학년도</th><th>종류</th><th>출처</th><th className="n">건수</th><th>등급제</th><th>상태</th><th></th></tr></thead>
        <tbody>{list.length ? list.map((d) => <tr key={d.id}>
          <td><b>{d.school_year}</b></td><td>{KIND[d.kind] ?? d.kind}</td><td className="small">{d.source ?? '-'}</td><td className="n">{d.row_count?.toLocaleString() ?? '-'}</td>
          <td>{d.grade_system ? `${d.grade_system}등급` : '-'}</td><td>{d.is_active ? <span className="chip ok">사용 중</span> : <span className="chip g">꺼짐</span>}</td>
          <td><button className="pill" onClick={() => toggle(d)}>{d.is_active ? '끄기' : '켜기'}</button></td></tr>)
          : <tr><td colSpan={7} className="mute" style={{ textAlign: 'center', padding: 30 }}>등록된 데이터가 없어요.</td></tr>}</tbody>
      </table></div>
    </div>
    <div className="gate" style={{ marginTop: 16 }}><span className="big"><Info /></span><div>
      <b>새 자료는 이렇게 넣어요</b>
      <p className="mute small" style={{ marginTop: 4 }}>유니브 배치표(수시·정시), 대학어디가 입결, 광문고 합격 결과처럼 양식이 제각각인 자료는 Claude에게 보내 주시면 표준 항목으로 바꿔 새 학년도 묶음으로 넣어요. 넣은 뒤 이 화면에서 켜고 끌 수 있어요. 모집요강의 수능 최저·면접은 '전형 규칙' 탭에서 직접 고칠 수 있어요.</p>
    </div></div>
  </>);
}
