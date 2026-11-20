import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { readDemo, writeDemo, type DemoState } from '@/lib/ballot';
const DemoContext = createContext<{ state: DemoState; ready: boolean; login: (email: string) => void; logout: () => void; vote: (category: string, nominee: string) => void; reset: () => void } | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>({ email: '', ballot: {} });
  const [ready, setReady] = useState(false);
  useEffect(() => { setState(readDemo()); setReady(true); }, []);
  useEffect(() => { if (ready) writeDemo(state); }, [state, ready]);
  return <DemoContext.Provider value={{ state, ready,
    login: email => setState(s => ({ ...s, email })),
    logout: () => setState(s => ({ ...s, email: '' })),
    vote: (category, nominee) => setState(s => ({ ...s, ballot: { ...s.ballot, [category]: nominee } })),
    reset: () => setState(s => ({ ...s, ballot: {} })),
  }}>{children}</DemoContext.Provider>;
}
export function useDemo() { const context = useContext(DemoContext); if (!context) throw new Error('DemoProvider is required'); return context; }
