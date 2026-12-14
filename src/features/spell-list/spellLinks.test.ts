import { describe, expect, it } from 'vitest';
import { newSpellList, type SpellList } from '../../types/spellList';
import type { Spell } from '../../types/statSheet';
import {
  globalLink,
  libraryLink,
  listLink,
  makeLookup,
  resolveSpell,
  setSync,
  unlinkSpell,
  withLink,
} from './spellLinks';
import { spellForSheet } from './spellListEdits';

const file: SpellList = {
  ...newSpellList('Spells'),
  spells: [
    { id: 's1', name: 'Fire Bolt', level: 0, damage: '1d10' },
    { id: 's2', name: 'Shield', level: 1, link: libraryLink('Shield (library)') },
  ],
};
const lookup = makeLookup({ 'spells.json': file }, [
  { name: 'Shield (library)', level: 1, description: 'Library text' },
]);

describe('fallback to the library', () => {
  it('a sheet spell made from a list spell that follows the library remembers the library', () => {
    const spell = spellForSheet(file.spells[1], 'spells.json');
    expect(spell.link).toEqual({ file: 'spells.json', spell: 's2', library: 'Shield (library)', sync: true });
  });

  it('shows the library spell when the list spell is gone', () => {
    const spell: Spell = {
      name: 'Old',
      level: 1,
      link: { file: 'spells.json', spell: 'removed', library: 'Shield (library)', sync: true },
    };
    expect(resolveSpell(spell, lookup)).toMatchObject({ name: 'Shield (library)', description: 'Library text' });
  });

  it('keeps following the list while its spell exists', () => {
    const spell: Spell = {
      name: 'Old',
      level: 1,
      link: { file: 'spells.json', spell: 's1', library: 'Shield (library)', sync: true },
    };
    expect(resolveSpell(spell, lookup)).toMatchObject({ name: 'Fire Bolt' });
  });
});

describe('resolveSpell', () => {
  it('keeps a spell that is not synced, even with a link', () => {
    const spell: Spell = { name: 'Mine', level: 2, link: listLink('spells.json', 's1', false) };
    expect(resolveSpell(spell, lookup)).toBe(spell);
  });

  it('takes the content of the source of a synced spell and keeps its own state', () => {
    const spell: Spell = { name: 'Old', level: 3, prepared: true, link: listLink('spells.json', 's1') };
    const shown = resolveSpell(spell, lookup);
    expect(shown).toMatchObject({ name: 'Fire Bolt', level: 0, damage: '1d10', prepared: true });
    expect(shown.link).toEqual(spell.link);
  });

  it('follows the hierarchy: sheet, list, campaign library', () => {
    const spell: Spell = { name: 'x', level: 9, link: listLink('spells.json', 's2') };
    expect(resolveSpell(spell, lookup)).toMatchObject({ name: 'Shield (library)', description: 'Library text' });
  });

  it('keeps the own copy when the source is missing', () => {
    const spell: Spell = { name: 'Mine', level: 2, link: listLink('gone.json', 'x') };
    expect(resolveSpell(spell, lookup)).toBe(spell);
  });

  it('survives a cycle between lists', () => {
    const loop: SpellList = {
      ...newSpellList('Loop'),
      spells: [{ id: 'x', name: 'X', level: 1, link: listLink('loop.json', 'x') }],
    };
    const spell: Spell = { name: 'S', level: 1, link: listLink('loop.json', 'x') };
    expect(resolveSpell(spell, makeLookup({ 'loop.json': loop }, [])).name).toBe('X');
  });
});

describe('link options', () => {
  it('turns updating off by baking in what is shown, and on again from the source', () => {
    const linked = withLink<Spell>({ name: 'Mine', level: 2 }, listLink('spells.json', 's1'), lookup);
    expect(linked.name).toBe('Fire Bolt');
    const copy = setSync(linked, false, lookup);
    expect(copy.link?.sync).toBeUndefined();
    expect(copy.link?.file).toBe('spells.json');
    expect(copy.name).toBe('Fire Bolt');
    expect(setSync({ ...copy, name: 'Edited' }, true, lookup).name).toBe('Fire Bolt');
  });

  it('unlinks keeping the shown content', () => {
    const spell = unlinkSpell<Spell>({ name: 'x', level: 1, link: libraryLink('Shield (library)') }, lookup);
    expect(spell.link).toBeUndefined();
    expect(spell.name).toBe('Shield (library)');
  });
});

describe('moving spells between lists and sheets', () => {
  it('a list spell becomes a linked sheet spell', () => {
    const spell = spellForSheet({ id: 's1', name: 'Fire Bolt', level: 0 }, 'spells.json');
    expect(spell).toMatchObject({ name: 'Fire Bolt', link: { file: 'spells.json', spell: 's1', sync: true } });
    expect('id' in spell).toBe(false);
  });
});

describe('global library', () => {
  const global = [{ name: 'Shield', level: 1, description: 'Global text' }];
  const withGlobal = makeLookup(
    { 'spells.json': file },
    [{ name: 'Shield', level: 1, description: 'Campaign text' }],
    global,
  );

  it('is the top of the hierarchy: a global link shows the global spell, not the campaign one of the same name', () => {
    const fromGlobal = resolveSpell({ name: 'Mine', level: 5, link: globalLink('Shield') } as Spell, withGlobal);
    expect(fromGlobal.description).toBe('Global text');
    const fromCampaign = resolveSpell({ name: 'Mine', level: 5, link: libraryLink('Shield') } as Spell, withGlobal);
    expect(fromCampaign.description).toBe('Campaign text');
  });

  it('chains through a list spell that links to the global library', () => {
    const list: SpellList = {
      ...newSpellList('L'),
      spells: [{ id: 'g', name: 'G', level: 1, link: globalLink('Shield') }],
    };
    const lookup = makeLookup({ 'l.json': list }, [], global);
    expect(resolveSpell({ name: 'S', level: 1, link: listLink('l.json', 'g') } as Spell, lookup).description).toBe(
      'Global text',
    );
  });

  it('keeps its own copy when the global spell is missing', () => {
    const spell: Spell = { name: 'Mine', level: 2, link: globalLink('Gone') };
    expect(resolveSpell(spell, withGlobal)).toBe(spell);
  });
});
