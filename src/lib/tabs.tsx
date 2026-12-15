import { House, Search, NotebookPen, Target, Users, ShieldCheck, ChartColumn } from 'lucide-react';
import type { ComponentType } from 'react';

export type Tab = { path: string; title: string; short: string; Icon: ComponentType<any>; need: 'member' | 'teacher' | 'admin' | null; desc: string };

export const TABS: Tab[] = [
  { path: '/', title: '홈', short: '홈', Icon: House, need: null, desc: '' },
  { path: '/grades', title: '내 성적', short: '성적', Icon: ChartColumn, need: 'member', desc: '학기별 내신과 모의고사 성적, 국영수사과 평균을 한눈에 봐요.' },
  { path: '/univ', title: '대학·학과 찾기', short: '대학', Icon: Search, need: 'member', desc: '내 5등급 내신으로 적정, 상향, 하향 대학을 학과와 지역별로 걸러 봐요.' },
  { path: '/record', title: '생기부 관리', short: '생기부', Icon: NotebookPen, need: 'member', desc: '창체 활동을 몇 학년 어디에 적었는지 기록하고 교사는 PDF 분석을 받아요.' },
  { path: '/strategy', title: '고3 원서 전략', short: '고3', Icon: Target, need: 'member', desc: '내신과 모의고사 2·3·4합으로 수시 6장 조합을 추천해요. 교사는 학생별로 돌려 볼 수 있어요.' },
  { path: '/students', title: '학생 조회', short: '학생', Icon: Users, need: 'teacher', desc: '반별로 묶인 전체 학생의 성적과 생기부 현황을 봐요.' },
  { path: '/admin', title: '관리자', short: '관리', Icon: ShieldCheck, need: 'admin', desc: '교사 승인, 명렬과 대입 데이터 업로드, 학년도 전환을 관리해요.' },
];
