/**
 * 광문고 전체명렬표 해석기
 * 양식: 학년별 시트, "학년-반 담임" 머리글 셀, 그 아래 번호 열과 이름 열(3칸 간격)
 * - (자퇴) (전출) (전학) (유예) 표기는 제외
 * - (전입) 표기는 포함하고 표기만 지움
 * - 이름 옆 날짜(예: 3/12)는 확인 목록으로 분리 (2026 명렬에서 이걸 빼면 현황표 인원과 일치)
 */
export type RosterRow = { grade: number; class_no: number; number: number; name: string };
export type RosterParse = { rows: RosterRow[]; skipped: string[]; review: RosterRow[] };

const LEFT = /\((자퇴|전출|전학|유예|퇴학|사망)|전출\)/;

export function parseRosterSheets(sheets: unknown[][][]): RosterParse {
  const rows: RosterRow[] = [], skipped: string[] = [], review: RosterRow[] = [];
  for (const sheet of sheets) {
    const heads: Record<number, { g: number; c: number }> = {};
    for (const row of sheet) {
      row.forEach((cell, ci) => {
        const m = typeof cell === 'string' ? cell.trim().match(/^(\d)-(\d{1,2})(\s|$)/) : null;
        if (m) heads[ci] = { g: +m[1], c: +m[2] };
      });
      for (const [k, h] of Object.entries(heads)) {
        const ci = +k, n = row[ci], nm = row[ci + 1];
        if (typeof n !== 'number' || typeof nm !== 'string' || !nm.trim()) continue;
        const name = nm.replace(/\s/g, '');
        const r = { grade: h.g, class_no: h.c, number: n, name: name.replace(/\(.*?\)/g, '').replace(/\d+\/\d+/g, '') };
        if (LEFT.test(name)) skipped.push(`${h.g}${String(h.c).padStart(2, '0')}${String(n).padStart(2, '0')}`);
        else if (/\d+\/\d+/.test(name)) review.push(r);
        else rows.push(r);
      }
    }
  }
  return { rows, skipped, review };
}

/** exceljs 셀 값 → 문자열/숫자 */
function plain(v: any): unknown {
  if (v == null) return null;
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((t: any) => t.text).join('');
    if ('result' in v) return plain(v.result);
    if ('text' in v) return v.text;
    if (v instanceof Date) return v.toISOString();
  }
  return v;
}

export async function readWorkbook(buf: ArrayBuffer): Promise<{ name: string; rows: unknown[][] }[]> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  return wb.worksheets.map((ws) => {
    const rows: unknown[][] = [];
    ws.eachRow({ includeEmpty: true }, (row) => {
      const vals = row.values as unknown[];
      rows.push(vals.slice(1).map(plain));
    });
    return { name: ws.name, rows };
  });
}

export function summarize(p: RosterParse) {
  const byGrade: Record<number, number> = {};
  p.rows.forEach((r) => (byGrade[r.grade] = (byGrade[r.grade] || 0) + 1));
  const classes = new Set(p.rows.map((r) => `${r.grade}-${r.class_no}`)).size;
  return { byGrade, classes };
}
