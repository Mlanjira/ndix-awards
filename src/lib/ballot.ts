import { categories, type Category } from '@/data/awards';
export type Ballot = Record<string, string>;
export type DemoState = { email: string; ballot: Ballot };
export const storageKey = 'ndix-awards-demo';
export function validEmail(email: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()); }
export function sanitizeBallot(value: unknown, catalog: Category[] = categories): Ballot {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(catalog.flatMap(category => {
    const pick = (value as Ballot)[category.id];
    return typeof pick === 'string' && category.nominees.some(n => n.id === pick) ? [[category.id, pick]] : [];
  }));
}
export function readDemo(catalog: Category[] = categories): DemoState {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '{}');
    return { email: typeof data.email === 'string' && validEmail(data.email) ? data.email : '', ballot: sanitizeBallot(data.ballot, catalog) };
  } catch { return { email: '', ballot: {} }; }
}
export function writeDemo(state: DemoState) { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* The preview still works when browser storage is unavailable. */ } }
export function resultsFor(category: Category, ballot: Ballot) {
  const counts = category.nominees.map(n => n.votes + (ballot[category.id] === n.id ? 1 : 0));
  const total = counts.reduce((a,b) => a + b, 0);
  return category.nominees.map((nominee, i) => {
    const count = counts[i] ?? nominee.votes;
    return { ...nominee, count, percentage: total > 0 ? count / total * 100 : 0 };
  });
}
