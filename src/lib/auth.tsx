import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, configured } from './supabase';

export type Me = {
  id: string;
  role: 'student' | 'parent' | 'teacher';
  display_name: string;
  parent_slot: number | null;
  teacher_status: 'pending' | 'active' | 'revoked' | null;
  is_admin: boolean;
  is_root_admin: boolean;
  dept: string | null;
  student_id: string | null;
  student_no: string | null;
  homeroom: string | null;
};

export type Level = 'guest' | 'member' | 'pending' | 'teacher' | 'admin';

type Ctx = { me: Me | null; level: Level; loading: boolean; refresh: () => Promise<void>; signOut: () => Promise<void>; applySession: (s: Session) => Promise<void> };
const AuthCtx = createContext<Ctx>(null!);

export function label(me: Me | null): string {
  if (!me) return '';
  if (me.role === 'student') return `${me.display_name}/학생`;
  if (me.role === 'parent') return `${me.display_name}/학부모${me.parent_slot}`;
  if (me.is_admin) return `${me.display_name}/관리자`;
  if (me.teacher_status === 'pending') return `${me.display_name}/승인 대기`;
  if (me.teacher_status === 'revoked') return `${me.display_name}/권한 해제`;
  return `${me.display_name}/교사`;
}

export function levelOf(me: Me | null): Level {
  if (!me) return 'guest';
  if (me.role !== 'teacher') return 'member';
  if (me.teacher_status !== 'active') return 'pending';
  return me.is_admin ? 'admin' : 'teacher';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(configured);

  const refresh = useCallback(async () => {
    if (!configured) return;
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) { setMe(null); setLoading(false); return; }
    const { data, error } = await supabase.rpc('me');
    setMe(error ? null : (data as Me));
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const { data } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' || ev === 'SIGNED_IN') refresh(); });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  const signOut = async () => { await supabase.auth.signOut(); setMe(null); };
  const applySession = async (s: Session) => {
    await supabase.auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
    await refresh();
  };

  return <AuthCtx.Provider value={{ me, level: levelOf(me), loading, refresh, signOut, applySession }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

/** 메뉴별 필요한 권한 */
export function allowed(level: Level, need: 'member' | 'teacher' | 'admin' | null): boolean {
  if (!need) return true;
  if (need === 'member') return level !== 'guest';
  if (need === 'teacher') return level === 'teacher' || level === 'admin';
  return level === 'admin';
}
