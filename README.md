# 광문진로나침반

광문고 학생·학부모·교사를 위한 진로진학 사이트입니다. 2028학년도(5등급제) 대입을 기준으로 대학·학과 찾기, 생기부 기록, 고3 원서 전략을 제공합니다.

- 화면: Vite + React + TypeScript (GitHub Pages로 배포)
- 데이터·로그인: Supabase (PostgreSQL, Auth, Edge Functions)
- Developed by chaeyeon.K

> 학생 실명·성적·생기부·명렬 파일은 이 저장소에 절대 올리지 않습니다. 데이터는 관리자 화면에서 Supabase로만 업로드합니다. (`.gitignore`가 xlsx, pdf, .env를 막고 있습니다.)

## 처음 한 번 설정하기

### 1. Supabase 프로젝트
1. https://supabase.com 에서 새 프로젝트를 만듭니다. 지역은 Northeast Asia (Seoul)를 고릅니다.
2. Authentication > Sign In / Providers 에서 **Allow new users to sign up을 끕니다.** 가입은 서버 함수만 할 수 있습니다.
3. SQL Editor에서 `supabase/migrations` 폴더의 SQL 파일을 이름 순서대로 실행합니다.

### 2. 서버 함수 배포
컴퓨터에 [Supabase CLI](https://supabase.com/docs/guides/cli)를 설치한 뒤 저장소 폴더에서:

```bash
supabase login
supabase link --project-ref <프로젝트 ref>
supabase secrets set ROOT_ADMIN_NAME=김채연
supabase functions deploy signup login reset-password admin-users roster-import
```

`ROOT_ADMIN_NAME`과 같은 이름으로 **가장 먼저** 교사 가입한 사람이 최초 관리자가 됩니다. 함수를 배포한 직후 바로 가입해 주세요.

### 3. 화면 실행·배포
1. `.env.example`을 `.env`로 복사하고 Supabase의 Project URL과 anon key를 넣습니다.
2. 로컬 실행: `npm install` 후 `npm run dev`
3. GitHub Pages 배포: 저장소 Settings > Pages 에서 Source를 **Deploy from a branch가 아니라 GitHub Actions**로 바꾸고, Settings > Secrets and variables > Actions 에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 등록합니다. main에 올리면 자동 배포됩니다.

> 배포 주소: https://chaeyeonssam.github.io/jinro/
>
> 이 저장소는 **공개(Public)** 입니다. 코드는 누구나 볼 수 있으므로 학생 데이터, `.env`, Supabase service role 키는 절대 커밋하지 마세요. 화면에 들어가는 anon key는 공개되어도 되는 키이고, 데이터는 Supabase의 권한(RLS)이 지킵니다.

### 4. 첫 운영
1. 관리자(김채연)로 가입·로그인합니다.
2. 관리자 > 명렬·학년도 전환에서 그 학년도 전체명렬표 엑셀을 올립니다.
3. 학생·학부모가 학년도·학번·이름으로 가입하면 명렬과 맞을 때 바로 승인됩니다.
4. 교사가 가입하면 관리자 > 교사 권한에서 승인합니다.

## 로그인 규칙
| 역할 | 아이디 | 비고 |
| --- | --- | --- |
| 학생 | 학년도 2자리 + 학번 (2621101) | 학년이 올라가면 새 아이디(2730101)가 추가되고 예전 아이디도 계속 사용 |
| 학부모 | 학생 아이디 + 학부모1/2 선택 | 학생 1명당 2명까지 |
| 교사 | 이름 | 관리자 승인 후 교사 메뉴 사용, 퇴직 시 권한 해제 |

비밀번호를 잊으면 가입 때 답한 확인 질문 10개 중 무작위 3개로 재설정합니다. 5번 틀리면 30분 잠기고, 담임(자기 반)이나 관리자가 임시 비밀번호를 발급할 수 있습니다.

## 학년도 전환
새 학년도 명렬을 올리면 작년 한 학년 아래의 같은 이름 학생과 자동으로 연결합니다. 동명이인은 관리자 화면의 확인 목록에서 직접 고릅니다. 계정·성적·기록은 학생에게 붙어 있어 그대로 따라갑니다.

## 폴더
```
src/                 화면 (pages, components, lib)
src/lib/roster.ts    전체명렬표 해석기
src/lib/grade.ts     9등급→5등급 환산, 판정
supabase/migrations  DB 스키마·권한(RLS)·함수
supabase/functions   가입·로그인·재설정·관리자·명렬 서버 함수
```

## 단계
1. 디자인·설계 (완료)
2. 기반: 로그인·권한·관리자·명렬 (이 버전)
3. 대학·학과 찾기: 대입 데이터 업로드와 템플릿, 판정, 광문고 합격컷
4. 생기부 관리: 창체 계획표 연동, PDF 분석
5. 고3 원서 전략: 추천 엔진
