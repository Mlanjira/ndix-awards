import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { readDemo, writeDemo, type DemoState } from '@/lib/ballot';
import { initialCatalog, readCatalog, writeCatalog } from '@/lib/award-catalog';
import type { Category } from '@/data/awards';
const DemoContext = createContext<{ state: DemoState; ready: boolean; catalog: Category[]; updateCatalog: (catalog: Category[]) => void; login: (email: string) => void; logout: () => void; vote: (category: string, nominee: string) => void; reset: () => void } | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>({ email: '', ballot: {} });
  const [ready, setReady] = useState(false);
  const [catalog, setCatalog] = useState<Category[]>(initialCatalog);
  useEffect(() => { const saved = readCatalog(); setCatalog(saved); setState(readDemo(saved)); setReady(true); }, []);
  useEffect(() => { if (ready) writeDemo(state); }, [state, ready]);
  useEffect(() => { if (ready) writeCatalog(catalog); }, [catalog, ready]);
  return <DemoContext.Provider value={{ state, ready, catalog,
    updateCatalog: next => { setCatalog(next); setState(s => ({ ...s, ballot: Object.fromEntries(Object.entries(s.ballot).filter(([category, nominee]) => next.some(c => c.id === category && c.nominees.some(n => n.id === nominee)))) })); },
    login: email => setState(s => ({ ...s, email })),
    logout: () => setState(s => ({ ...s, email: '' })),
    vote: (category, nominee) => setState(s => ({ ...s, ballot: { ...s.ballot, [category]: nominee } })),
    reset: () => setState(s => ({ ...s, ballot: {} })),
  }}>{children}</DemoContext.Provider>;
}
export function useDemo() { const context = useContext(DemoContext); if (!context) throw new Error('DemoProvider is required'); return context; }
