-- 서버 설정값 (클라이언트 접근 불가, Edge Function만 사용)
create table if not exists app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz default now()
);
alter table app_settings enable row level security;
revoke all on app_settings from anon, authenticated;
-- 최초 관리자 이름은 SQL Editor에서 직접 넣음 (저장소에 실명 기록하지 않음)
-- insert into app_settings(key, value) values ('root_admin_name', '<이름>');
