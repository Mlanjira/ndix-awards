import { beforeEach, describe, expect, it } from 'vitest';
import { catalogKey, initialCatalog, moveNominee, readCatalog, removeCategory, writeCatalog } from '@/lib/award-catalog';
import { resultsFor, sanitizeBallot } from '@/lib/ballot';

describe('Awards administration catalog', () => {
  beforeEach(() => localStorage.removeItem(catalogKey));
  it('persists category edits and new nominees', () => {
    const catalog = initialCatalog();
    const category = catalog[0];
    if (!category) throw new Error('Missing fixture');
    category.title = 'Gospel Choir';
    category.nominees.push({ id: 'new-choir', name: 'New Choir', tagline: 'Local voices', accent: 'leaf', votes: 0 });
    writeCatalog(catalog);
    expect(readCatalog()[0]?.title).toBe('Gospel Choir');
    expect(readCatalog()[0]?.nominees.at(-1)?.name).toBe('New Choir');
  });
  it('moves a nominee to the chosen category exactly once', () => {
    const catalog = initialCatalog();
    const nominee = catalog[0]?.nominees[0];
    if (!nominee) throw new Error('Missing fixture');
    const moved = moveNominee(catalog, 'best-gospel-group', 'best-upcoming-artist', nominee);
    expect(moved[0]?.nominees.some(n => n.id === 'voices-of-hope')).toBe(false);
    expect(moved[1]?.nominees.filter(n => n.id === 'voices-of-hope')).toHaveLength(1);
  });
  it('deletes a category with its nominees and removes stale ballot picks', () => {
    const catalog = removeCategory(initialCatalog(), 'best-gospel-group');
    expect(catalog.map(c => c.id)).toEqual(['best-upcoming-artist']);
    expect(sanitizeBallot({ 'best-gospel-group': 'voices-of-hope', 'best-upcoming-artist': 'mercy-k' }, catalog)).toEqual({ 'best-upcoming-artist': 'mercy-k' });
  });
  it('accepts votes for added categories', () => {
    const category = { id: 'dance', title: 'Best Dancer', blurb: '', accent: 'coral' as const, nominees: [{ id: 'brandon', name: 'Brandon', tagline: '', accent: 'leaf' as const, votes: 0 }] };
    expect(sanitizeBallot({ dance: 'brandon' }, [category])).toEqual({ dance: 'brandon' });
    expect(resultsFor(category, { dance: 'brandon' })[0]?.count).toBe(1);
    expect(resultsFor(category, {})[0]?.percentage).toBe(0);
  });
  it('preserves an intentionally empty catalog', () => { writeCatalog([]); expect(readCatalog()).toEqual([]); });
});
