// 대학 찾기·원서 전략이 같이 쓰는 행 모양과 조회 열
export type UnivRow = {
  id: string; univ: string; region: string; type: string; track: string; dept: string; major_l: string; major_m: string;
  quota: number | null; comp_rate: number | null; cut70_5: number | null; cut70_raw: number | null; extra: Record<string, string> | null; source: string; school_year: number | null;
  csat_min: string | null; method: string | null; interview: string | null; interview_type: string | null; rule_note: string | null; rule_source: string | null; rule_year: number | null;
  jungsi_group: string | null; cut_pct50: number | null; cut_pct70: number | null; ratio: string | null; eng_method: string | null; qualitative: boolean | null; school_record: boolean | null;
};
export const UNIV_COLS = 'id,univ,region,type,track,dept,major_l,major_m,quota,comp_rate,cut70_5,cut70_raw,extra,source,school_year,csat_min,method,interview,interview_type,rule_note,rule_source,rule_year,jungsi_group,cut_pct50,cut_pct70,ratio,eng_method,qualitative,school_record';

export const TYPE_DESC: Record<string, string> = {
  교과: '학생부 교과 성적(내신 등급)을 숫자로 계산해 뽑아요. 대학에 따라 서류나 면접이 조금 더해지기도 해요.',
  종합: '학생부 전체(교과 성적, 세특, 창체, 행동특성)를 읽고 정성평가해요. 서류 100%이거나 2단계 면접이 있어요.',
  정시: '수능 점수로 뽑아요. 일부 대학은 면접이나 학생부(교과·정성평가)를 함께 반영해요.',
  특수: '사관학교 등 별도 선발이에요. 1차 시험, 체력검정, 면접이 있어요.',
};

/** 면접이 있는 전형인지: 요강 규칙의 면접 유형·면접 칸으로 판단 (요강이 없으면 모름 → null) */
export function hasInterview(r: Pick<UnivRow, 'interview' | 'interview_type' | 'qualitative'>): boolean | null {
  if (r.interview_type) return !/^없음/.test(r.interview_type);
  if (r.interview) return !/^없음/.test(r.interview);
  return null;
}
