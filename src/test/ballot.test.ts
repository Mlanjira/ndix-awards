import { describe, expect, it } from 'vitest';
import { categories, votingStatus } from '@/data/awards';
import { readDemo, resultsFor, sanitizeBallot, storageKey, validEmail, writeDemo } from '@/lib/ballot';
const gospel = categories.find(c => c.id === 'best-gospel-group');
const upcoming = categories.find(c => c.id === 'best-upcoming-artist');
if (!gospel || !upcoming) throw new Error('Required award categories are missing');
describe('Static awards ballot', () => {
  it('has exactly two categories with four nominees each', () => {
    expect(categories).toHaveLength(2);
    expect(categories.map(c => c.nominees.length)).toEqual([4,4]);
  });
  it('keeps the fixed 25-day voting window', () => { expect(votingStatus).toBe('Voting open · 25 days left'); });
  it('adds exactly one vote to the current pick', () => {
    expect(resultsFor(gospel, { 'best-gospel-group': 'voices-of-hope' }).map(n => n.count)).toEqual([121,95,80,60]);
  });
  it('switches without adding a second vote', () => {
    expect(resultsFor(gospel, { 'best-gospel-group': 'grace-harmony' }).map(n => n.count)).toEqual([120,96,80,60]);
  });
  it('resets to the original counts in both categories', () => {
    expect(resultsFor(gospel, {}).map(n => n.count)).toEqual([120,95,80,60]);
    expect(resultsFor(upcoming, {}).map(n => n.count)).toEqual([140,110,75,50]);
  });
  it('accepts any valid email without a password', () => {
    expect(validEmail('chikondi@example.com')).toBe(true);
    expect(validEmail('not-an-email')).toBe(false);
  });
  it('persists email and ballot through browser storage', () => {
    const state = { email: 'chikondi@example.com', ballot: { 'best-upcoming-artist': 'mercy-k' } };
    writeDemo(state); expect(readDemo()).toEqual(state); localStorage.removeItem(storageKey);
  });
  it('rejects picks from the wrong category or unknown categories', () => {
    expect(sanitizeBallot({ 'best-gospel-group': 'mercy-k', unknown: 'voices-of-hope' })).toEqual({});
  });
});