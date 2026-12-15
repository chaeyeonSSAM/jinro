// 명렬 반영과 학년도 전환 확인 목록 처리 (관리자 전용)
import { handle, json, fail } from '../_shared/http.ts';
import { admin, requireAdmin } from '../_shared/supa.ts';
import { cleanName } from '../_shared/rules.ts';

Deno.serve(handle(async (b, req) => {
  const me = await requireAdmin(req);
  if (!me) return fail('관리자만 할 수 있어요.', 403);

  if (b.action === 'import') {
    const year = Number(b.school_year);
    if (!(year >= 2024 && year <= 2100)) return fail('학년도를 확인해 주세요.');
    const rows = (Array.isArray(b.rows) ? b.rows : []).map((r: any) => ({
      grade: Number(r.grade), class_no: Number(r.class_no), number: Number(r.number), name: cleanName(r.name),
    })).filter((r: any) => r.grade >= 1 && r.grade <= 3 && r.class_no >= 1 && r.class_no <= 30 && r.number >= 1 && r.number <= 60 && r.name);
    if (!rows.length) return fail('반영할 학생이 없어요.');
    const { data, error } = await admin.rpc('import_roster', { p_year: year, p_rows: rows });
    if (error) { console.error(error); return fail('명렬을 반영하지 못했어요.', 500); }
    await admin.from('roster_uploads').insert({ school_year: year, file_path: String(b.file_name ?? '').slice(0, 200), counts: { ...data, rows: rows.length, ...(b.counts ?? {}) }, uploaded_by: me.id });
    return json({ result: data });
  }

  if (b.action === 'review_list') {
    const { data } = await admin.from('roster_review').select('*').eq('resolved', false).order('grade').order('class_no').order('number');
    const ids = [...new Set((data ?? []).flatMap((r) => r.candidates))];
    const { data: cands } = ids.length
      ? await admin.from('enrollments').select('student_id, school_year, student_no, grade, class_no').in('student_id', ids).order('school_year', { ascending: false })
      : { data: [] };
    return json({ reviews: data ?? [], candidates: cands ?? [] });
  }

  if (b.action === 'resolve') {
    const { error } = await admin.rpc('resolve_roster_review', { p_id: b.id, p_student: b.student_id ?? null });
    if (error) return fail('처리하지 못했어요.', 400);
    return json({ ok: true });
  }

  if (b.action === 'uploads') {
    const { data } = await admin.from('roster_uploads').select('school_year, file_path, counts, created_at').order('created_at', { ascending: false }).limit(20);
    return json({ uploads: data ?? [] });
  }
  return fail('알 수 없는 요청이에요.');
}));
