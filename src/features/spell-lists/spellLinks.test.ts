import { describe, expect, it } from 'vitest';
import { newSpellLists, type SpellLists } from '../../types/spellLists';
import type { Spell } from '../../types/statSheet';
import { libraryLink, listLink, makeLookup, resolveSpell, setSync, unlinkSpell, withLink } from './spellLinks';
import { spellForSheet } from './spellListEdits';

const file: SpellLists = {
  ...newSpellLists('Spells'),
  spells: [
    { id: 's1', name: 'Fire Bolt', level: 0, damage: '1d10' },
    { id: 's2', name: 'Shield', level: 1, link: libraryLink('Shield (library)') },
  ],
};
const lookup = makeLookup({ 'spells.json': file }, [
  { name: 'Shield (library)', level: 1, description: 'Library text' },
]);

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
    const loop: SpellLists = {
      ...newSpellLists('Loop'),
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
