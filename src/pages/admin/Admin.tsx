import { useState } from 'react';
import { UserCheck, FileSpreadsheet, Database, Settings, ChartColumn, ListChecks } from 'lucide-react';
import Teachers from './Teachers';
import Roster from './Roster';
import DataUpload from './DataUpload';
import Rules from './Rules';
import Grades from './Grades';
import TrackRules from './TrackRules';

const SUBS = [
  { k: 'teachers', t: '교사 권한', I: UserCheck },
  { k: 'roster', t: '명렬·학년도 전환', I: FileSpreadsheet },
  { k: 'grades', t: '성적', I: ChartColumn },
  { k: 'data', t: '대입 데이터', I: Database },
  { k: 'track', t: '전형 규칙', I: ListChecks },
  { k: 'rules', t: '판정·환산 기준', I: Settings },
] as const;

export default function Admin() {
  const [sub, setSub] = useState<(typeof SUBS)[number]['k']>('teachers');
  return (
    <div className="wrap" style={{ paddingBottom: 40 }}>
      <div className="page-h"><div><h1 style={{ fontSize: 32 }}>관리자</h1><p className="mute" style={{ marginTop: 6 }}>교사 승인, 명렬, 성적, 대입 데이터, 학년도 전환을 여기서 관리해요.</p></div></div>
      <div className="subtabs" role="tablist">
        {SUBS.map(({ k, t, I }) => <button key={k} role="tab" aria-selected={sub === k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}><I size={18} />{t}</button>)}
      </div>
      {sub === 'teachers' && <Teachers />}
      {sub === 'roster' && <Roster />}
      {sub === 'grades' && <Grades />}
      {sub === 'data' && <DataUpload />}
      {sub === 'track' && <TrackRules />}
      {sub === 'rules' && <Rules />}
    </div>
  );
}
