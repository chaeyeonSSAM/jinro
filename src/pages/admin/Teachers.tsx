import { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { callFn } from '../../lib/supabase';
import { useUi } from '../../lib/ui';

type T = { id: string; display_name: string; dept: string | null; teacher_status: 'pending' | 'active' | 'revoked'; is_admin: boolean; is_root_admin: boolean; teacher_homerooms: { homeroom: string; school_year: number }[] };

export default function Teachers() {
  const [list, setList] = useState<T[] | null>(null);
  const [err, setErr] = useState('');
  const { toast, sheet } = useUi();
  const load = () => callFn('admin-users', { action: 'list_teachers' }).then((r) => setList(r.teachers)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const act = async (t: T, action: string, value?: boolean) => {
    try {
      await callFn('admin-users', { action, id: t.id, value });
      toast({ approve: '교사 권한을 승인했어요', revoke: '권한을 해제했어요', reject: '요청을 거절했어요', set_admin: value ? '관리자로 지정했어요' : '관리자를 해제했어요' }[action] ?? '저장했어요');
      load();
    } catch (e: any) { toast(e.message); }
  };
  const confirm = (t: T, action: string, title: string, body: string, value?: boolean) =>
    sheet({ title, body, acts: [{ label: '취소', kind: 'g' }, { label: '확인', kind: action === 'revoke' || action === 'reject' ? 'r' : 'p', onClick: () => act(t, action, value) }] });
  const resetPw = async (t: T) => {
    try {
      const r = await callFn('admin-users', { action: 'reset_password', id: t.id });
      sheet({ title: '임시 비밀번호', body: `${t.display_name} 선생님께 전달해 주세요: ${r.tempPassword}`, acts: [{ label: '확인' }] });
    } catch (e: any) { toast(e.message); }
  };

  if (err) return <div className="msg no">{err}</div>;
  if (!list) return <div className="center"><div className="spin" /></div>;
  const by = (s: string[]) => list.filter((t) => s.includes(t.teacher_status));
  const yr = (() => { const d = new Date(); return d.getMonth() + 1 >= 3 ? d.getFullYear() : d.getFullYear() - 1; })();
  const hr = (t: T) => t.teacher_homerooms.find((h) => h.school_year === yr)?.homeroom;
  const hrNext = (t: T) => t.teacher_homerooms.find((h) => h.school_year === yr + 1)?.homeroom;
  const row = (t: T) => (
    <div className="li" key={t.id}>
      <span className="av"><User size={20} /></span>
      <div className="meta"><b>{t.display_name}</b><span className="mute small">{t.dept ?? '부서 미입력'} · {hr(t) ? `${hr(t)} 담임` : '비담임'}{hrNext(t) ? ` · ${yr + 1} ${hrNext(t)} 담임` : ''}</span></div>
      {t.is_root_admin ? <span className="chip r">최초 관리자</span> : t.is_admin ? <span className="chip r">관리자</span>
        : t.teacher_status === 'active' ? <span className="chip ok">교사 승인</span> : t.teacher_status === 'revoked' ? <span className="chip g">권한 해제</span> : <span className="chip w">승인 대기</span>}
      <div className="acts">
        {t.is_root_admin ? null : t.teacher_status === 'pending' ? (<>
          <button className="btn p sm" onClick={() => act(t, 'approve')}>승인</button>
          <button className="btn g sm" onClick={() => confirm(t, 'reject', '가입 요청을 거절할까요?', `${t.display_name} 님의 계정이 삭제돼요.`)}>거절</button>
        </>) : t.teacher_status === 'active' ? (<>
          <button className="btn s sm" onClick={() => act(t, 'set_admin', !t.is_admin)}>{t.is_admin ? '관리자 해제' : '관리자 지정'}</button>
          <button className="btn g sm" onClick={() => resetPw(t)}>비밀번호 초기화</button>
          <button className="btn g sm" onClick={() => confirm(t, 'revoke', '교사 권한을 해제할까요?', '퇴직·전출한 교사는 해제하면 학생 정보에 더 이상 접근할 수 없어요. 나중에 다시 승인할 수 있어요.')}>권한 해제</button>
        </>) : <button className="btn s sm" onClick={() => act(t, 'approve')}>다시 승인</button>}
      </div>
    </div>
  );
  return (<>
    <div className="kpis">
      <div className="kpi"><b>{by(['pending']).length}</b><span>승인 대기</span></div>
      <div className="kpi"><b>{by(['active']).length}</b><span>승인된 교사</span></div>
      <div className="kpi"><b>{list.filter((t) => t.is_admin).length}</b><span>관리자</span></div>
      <div className="kpi"><b>{by(['revoked']).length}</b><span>권한 해제</span></div>
    </div>
    <div className="card"><h3>승인 대기</h3><div className="list">{by(['pending']).map(row)}{!by(['pending']).length && <p className="mute" style={{ padding: '14px 0' }}>대기 중인 요청이 없어요.</p>}</div></div>
    <div className="card" style={{ marginTop: 14 }}><h3>교사·관리자</h3><div className="list">{by(['active', 'revoked']).map(row)}</div></div>
  </>);
}
