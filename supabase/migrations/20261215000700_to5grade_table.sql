-- 9→5등급 환산을 '내신 등급 변환표(5등급→9등급)'의 9등급(평균) 열 기준으로 변경 (사용자 요청 2026-12-15)
-- 5등급 1.00~2.95: 표를 거꾸로 보간. 9등급 4.86 초과: 누적 비율 중앙값 보간식에 이어 붙여 9.00→5.00으로 외삽(가정)
create or replace function to_5grade_pct(g9 numeric) returns numeric language plpgsql immutable set search_path = public as $$
declare m9 numeric[] := array[2,7.5,17,31.5,50,68.5,83,92.5,98]; m5 numeric[] := array[5,22,50,78,95]; p numeric; i int;
begin
  g9 := least(greatest(g9,1),9);
  for i in 2..9 loop if g9 <= i then p := m9[i-1] + (m9[i]-m9[i-1])*(g9-(i-1)); exit; end if; end loop;
  if p <= m5[1] then return 1; end if;
  for i in 2..5 loop if p <= m5[i] then return i-1 + (p-m5[i-1])/(m5[i]-m5[i-1]); end if; end loop;
  return 5;
end $$;

create or replace function to_5grade(g9 numeric) returns numeric language plpgsql immutable set search_path = public as $$
declare t5 numeric[] := array[1.00,1.05,1.10,1.15,1.20,1.25,1.30,1.35,1.40,1.45,1.50,1.55,1.60,1.65,1.70,1.75,1.80,1.85,1.90,1.95,
                              2.00,2.05,2.10,2.15,2.20,2.25,2.30,2.35,2.40,2.45,2.50,2.55,2.60,2.65,2.70,2.75,2.80,2.85,2.90,2.95];
        t9 numeric[] := array[1.18,1.36,1.51,1.63,1.73,1.85,1.95,2.05,2.14,2.25,2.34,2.42,2.48,2.61,2.69,2.79,2.82,2.97,3.06,3.15,
                              3.21,3.33,3.40,3.53,3.60,3.68,3.77,3.86,3.97,4.03,4.11,4.20,4.27,4.38,4.45,4.54,4.62,4.71,4.78,4.86];
        i int; n int := 40; off numeric;
begin
  if g9 is null then return null; end if;
  if g9 <= t9[1] then return 1; end if;
  if g9 <= t9[n] then
    for i in 2..n loop
      if g9 <= t9[i] then return round(t5[i-1] + (t5[i]-t5[i-1])*(g9-t9[i-1])/(t9[i]-t9[i-1]), 2); end if;
    end loop;
  end if;
  off := (t5[n] - to_5grade_pct(t9[n])) * (9 - least(g9,9)) / (9 - t9[n]);
  return round(least(5, to_5grade_pct(g9) + off), 2);
end $$;
revoke execute on function to_5grade_pct(numeric) from anon;
-- 기존 입결 다시 환산 (트리거가 cut*_5 를 새 식으로 채움)
update results set grade_system = grade_system where grade_system = 9;
