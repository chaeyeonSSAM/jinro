import { useAuth } from '../lib/auth';
import GradeView from '../components/GradeView';
import { Link } from 'react-router-dom';

export default function MyGrades() {
  const { me } = useAuth();
  return (
    <div className="wrap" style={{ paddingBottom: 40 }}>
      <div className="page-h"><div><h1 style={{ fontSize: 32 }}>내 성적</h1>
        <p className="mute" style={{ marginTop: 6 }}>학교에서 올린 내신과 모의고사 성적이에요. 국영수사과 평균은 <Link to="/univ">대학·학과 찾기</Link>의 내 등급으로 자동으로 들어가요.</p></div></div>
      {me?.student_id ? <GradeView studentId={me.student_id} /> : <p className="mute">학생·학부모 계정에서 볼 수 있어요. 선생님은 학생 조회 메뉴에서 학생을 눌러 보세요.</p>}
    </div>
  );
}
