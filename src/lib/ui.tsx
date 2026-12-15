import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

type SheetAct = { label: string; kind?: 'p' | 'g' | 's' | 'r'; onClick?: () => void };
type SheetSpec = { icon?: ReactNode; title: string; body?: ReactNode; acts?: SheetAct[]; content?: ReactNode };
type Ctx = { toast: (t: string) => void; sheet: (s: SheetSpec) => void; close: () => void };
const UiCtx = createContext<Ctx>(null!);

export function UiProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState('');
  const [s, setS] = useState<SheetSpec | null>(null);
  const timer = useRef<number>(0);
  const toast = useCallback((msg: string) => {
    setT(msg); clearTimeout(timer.current); timer.current = window.setTimeout(() => setT(''), 2400);
  }, []);
  const close = useCallback(() => setS(null), []);
  const { pathname } = useLocation();
  useEffect(() => { setS(null); }, [pathname]); // 다른 화면으로 가면 시트를 닫음
  return (
    <UiCtx.Provider value={{ toast, sheet: setS, close }}>
      {children}
      <div className={`dim ${s ? 'on' : ''}`} onClick={(e) => e.target === e.currentTarget && close()} onKeyDown={(e) => e.key === 'Escape' && close()}>
        {s && (
          <div className="sheet" role="dialog" aria-modal="true" aria-label={s.title}>
            {s.icon && <div className="big">{s.icon}</div>}
            <h2>{s.title}</h2>
            {s.body && <p className="mute" style={{ marginTop: 8 }}>{s.body}</p>}
            {s.content}
            {s.acts && (
              <div className="acts" style={s.acts.length === 1 ? { gridTemplateColumns: '1fr' } : undefined}>
                {s.acts.map((a) => (
                  <button key={a.label} className={`btn ${a.kind ?? 'p'}`} onClick={() => { close(); a.onClick?.(); }}>{a.label}</button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className={`toast ${t ? 'on' : ''}`} role="status">{t}</div>
    </UiCtx.Provider>
  );
}
export const useUi = () => useContext(UiCtx);

export function Msg({ kind, children }: { kind: 'ok' | 'no' | 'info' | 'warn'; children: ReactNode }) {
  return <div className={`msg ${kind}`} role={kind === 'no' ? 'alert' : undefined}>{children}</div>;
}
