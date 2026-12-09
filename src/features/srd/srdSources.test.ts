import { describe, expect, it } from 'vitest';
import { open5eCategories, sourceEdition, sourceOpen5e, srdCategoryOf } from './srdSources';

describe('SRD sources', () => {
  it('maps a source to D&D 5e API editions and Open5e documents', () => {
    expect([sourceEdition('all'), sourceOpen5e('all')]).toEqual(['all', 'both']);
    expect([sourceEdition('official'), sourceOpen5e('official')]).toEqual(['all', null]);
    expect([sourceEdition('2014'), sourceOpen5e('2014')]).toEqual(['2014', null]);
    expect([sourceEdition('a5e'), sourceOpen5e('a5e')]).toEqual([null, 'a5e']);
    expect([sourceEdition('open5e'), sourceOpen5e('open5e')]).toEqual([null, 'open5e']);
  });

  it('searches Open5e in every library except for class features and invocations', () => {
    expect(open5eCategories('features', 'all')).toEqual(['feats', 'backgrounds']);
    expect(open5eCategories('features', 'backgrounds')).toEqual(['backgrounds']);
    expect(open5eCategories('features', 'invocations')).toEqual([]);
    expect(open5eCategories('spells', 'all')).toEqual(['spells']);
    expect(open5eCategories('equipment', 'all')).toEqual(['items', 'magicitems']);
    expect(open5eCategories('equipment', 'magic-items')).toEqual(['magicitems']);
    expect(open5eCategories('monsters', 'all')).toEqual(['creatures']);
    expect(srdCategoryOf('magicitems')).toBe('magic-items');
  });
});
