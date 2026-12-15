-- 확인 질문: 10개 중 하나를 골라 답 하나만 저장 (사용자 결정 2026-12-15)
create or replace function set_security_answer(p_user uuid, p_no int, p_answer text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_no is null or p_no < 1 or p_no > 20 then raise exception 'bad question'; end if;
  if normalize_answer(p_answer) = '' then raise exception 'empty answer'; end if;
  delete from security_answers where user_id = p_user;
  insert into security_answers(user_id, question_no, answer_hash)
  values (p_user, p_no, crypt(normalize_answer(p_answer), gen_salt('bf')));
end $$;
revoke execute on function set_security_answer(uuid, int, text) from public, anon, authenticated;
