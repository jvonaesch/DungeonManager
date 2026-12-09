import { describe, expect, it } from 'vitest';
import { groupSource, open5eCategories, sourceChoices, sourceEdition, sourceOpen5e } from './srdSources';

describe('SRD sources', () => {
  it('offers Open5e sources for features and spells only', () => {
    expect(sourceChoices('spells').map((c) => c.value)).toEqual(['all', 'official', '2014', '2024', 'a5e', 'open5e']);
    expect(sourceChoices('equipment').map((c) => c.value)).toEqual(['all', '2014', '2024']);
    expect(groupSource('a5e', 'monsters')).toBe('all');
    expect(groupSource('official', 'equipment')).toBe('all');
    expect(groupSource('2014', 'equipment')).toBe('2014');
  });

  it('maps a source to D&D 5e API editions and Open5e documents', () => {
    expect([sourceEdition('all'), sourceOpen5e('all', 'features')]).toEqual(['all', 'both']);
    expect([sourceEdition('official'), sourceOpen5e('official', 'features')]).toEqual(['all', null]);
    expect([sourceEdition('2014'), sourceOpen5e('2014', 'spells')]).toEqual(['2014', null]);
    expect([sourceEdition('a5e'), sourceOpen5e('a5e', 'spells')]).toEqual([null, 'a5e']);
    expect(sourceOpen5e('all', 'equipment')).toBeNull();
  });

  it('searches Open5e for feats, backgrounds and spells', () => {
    expect(open5eCategories('features', 'all')).toEqual(['feats', 'backgrounds']);
    expect(open5eCategories('features', 'backgrounds')).toEqual(['backgrounds']);
    expect(open5eCategories('features', 'invocations')).toEqual([]);
    expect(open5eCategories('spells', 'all')).toEqual(['spells']);
  });
});
