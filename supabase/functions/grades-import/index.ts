// 성적 반영 (관리자 전용): 내신(학기말 종합성적)과 모의고사(전국연합학력평가)
import { handle, json, fail } from '../_shared/http.ts';
import { admin, requireAdmin } from '../_shared/supa.ts';

const n = (v: unknown, lo: number, hi: number) => { const x = Number(v); return Number.isInteger(x) && x >= lo && x <= hi ? x : null; };

Deno.serve(handle(async (b, req) => {
  const me = await requireAdmin(req);
  if (!me) return fail('관리자만 할 수 있어요.', 403);

  if (b.action === 'uploads') {
    const { data } = await admin.from('grade_uploads').select('kind, school_year, grade, term, file_name, counts, created_at').order('created_at', { ascending: false }).limit(30);
    return json({ uploads: data ?? [] });
  }

  const kind = b.kind === 'mock' ? 'mock' : b.kind === 'school' ? 'school' : null;
  const year = n(b.school_year, 2020, 2100), grade = n(b.grade, 1, 3);
  const term = kind === 'mock' ? n(b.month, 1, 12) : n(b.semester, 1, 2);
  if (!kind || !year || !grade || !term) return fail('학년도, 학년, 학기(또는 시행 월)를 확인해 주세요.');
  const rows = Array.isArray(b.rows) ? b.rows : [];
  if (!rows.length) return fail('반영할 학생이 없어요.');
  if (rows.length > 1500) return fail('한 번에 1,500명까지 올릴 수 있어요.');

  const { data, error } = kind === 'school'
    ? await admin.rpc('import_school_grades', { p_year: year, p_grade: grade, p_sem: term, p_rows: rows })
    : await admin.rpc('import_mock_scores', { p_year: year, p_grade: grade, p_month: term, p_rows: rows });
  if (error) { console.error(error); return fail('성적을 반영하지 못했어요. 파일 양식을 확인해 주세요.', 500); }
  await admin.from('grade_uploads').insert({
    kind, school_year: year, grade, term, file_name: String(b.file_name ?? '').slice(0, 200),
    counts: { rows: rows.length, matched: data.matched, unmatched: (data.unmatched ?? []).length }, uploaded_by: me.id,
  });
  return json({ result: data });
}));
