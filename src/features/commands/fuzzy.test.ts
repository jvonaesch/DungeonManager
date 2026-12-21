import { describe, expect, it } from 'vitest';
import { fuzzyFilter, fuzzyScore } from './fuzzy';

describe('fuzzy search', () => {
  it('needs the letters in order, ignoring case and spaces', () => {
    expect(fuzzyScore('prs', 'Print stat sheet')).not.toBeNull();
    expect(fuzzyScore('SHEET pr', 'Print stat sheet')).toBeNull();
    expect(fuzzyScore('', 'anything')).toBe(0);
  });

  it('ranks consecutive and word-start matches first', () => {
    const items = ['Open settings', 'Print or save as PDF', 'Print'];
    expect(fuzzyFilter('print', items, (s) => s)).toEqual(['Print', 'Print or save as PDF']);
    expect(fuzzyFilter('sett', items, (s) => s)).toEqual(['Open settings']);
  });

  it('keeps the order for an empty query', () => {
    expect(fuzzyFilter('', ['b', 'a'], (s) => s)).toEqual(['b', 'a']);
  });
});
