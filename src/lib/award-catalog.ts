import { categories, type Category, type Accent } from '@/data/awards';

export const catalogKey = 'ndix-awards-catalog';
export const accents: Accent[] = ['coral', 'mustard', 'cobalt', 'pink', 'leaf'];
export function initialCatalog(): Category[] { return structuredClone(categories); }
export function readCatalog(): Category[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(catalogKey) || 'null');
    if (!Array.isArray(stored)) return initialCatalog();
    const valid = stored.every(c => c && typeof c.id === 'string' && typeof c.title === 'string' && typeof c.blurb === 'string' && accents.includes(c.accent) && Array.isArray(c.nominees) && c.nominees.every((n: Record<string, unknown>) => typeof n['id'] === 'string' && typeof n['name'] === 'string' && typeof n['tagline'] === 'string' && accents.includes(n['accent'] as Accent) && typeof n['votes'] === 'number' && Number.isFinite(n['votes']) && n['votes'] >= 0));
    return valid ? stored as Category[] : initialCatalog();
  } catch { return initialCatalog(); }
}
export function writeCatalog(catalog: Category[]) { try { localStorage.setItem(catalogKey, JSON.stringify(catalog)); } catch { /* Changes remain usable for this session. */ } }
export function removeCategory(catalog: Category[], id: string) { return catalog.filter(c => c.id !== id); }
export function moveNominee(catalog: Category[], sourceId: string, destinationId: string, nominee: Category['nominees'][number]) {
  if (!catalog.some(c => c.id === destinationId)) return catalog;
  return catalog.map(c => ({ ...c, nominees: [...c.nominees.filter(n => !(n.id === nominee.id && (c.id === sourceId || c.id === destinationId))), ...(c.id === destinationId ? [nominee] : [])] }));
}
