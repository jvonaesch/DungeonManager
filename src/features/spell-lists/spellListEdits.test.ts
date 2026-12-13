import { describe, expect, it } from 'vitest';
import { newSpellLists, type SpellLists } from '../../types/spellLists';
import {
  addSpell,
  dropSpell,
  listedSpell,
  markSpellMovedOut,
  moveSpell,
  newSpell,
  readSpellDrag,
  removeSpell,
  swapSpells,
  takeSpellMovedOut,
  updateSpell,
} from './spellListEdits';

const file: SpellLists = {
  ...newSpellLists('Wizard'),
  spells: [
    { id: 's1', name: 'Fire Bolt', level: 0 },
    { id: 's2', name: 'Shield', level: 1 },
    { id: 's3', name: 'Fireball', level: 3 },
  ],
};
const names = (f: SpellLists) => f.spells.map((s) => s.name);

describe('spell list edits', () => {
  it('adds an empty spell with a unique id, at the end or at an index', () => {
    const spell = newSpell(file);
    expect(file.spells.map((s) => s.id)).not.toContain(spell.id);
    expect(names(addSpell(file, spell))).toEqual(['Fire Bolt', 'Shield', 'Fireball', '']);
    expect(names(addSpell(file, spell, 1))).toEqual(['Fire Bolt', '', 'Shield', 'Fireball']);
  });

  it('moves a spell and clamps at the ends', () => {
    expect(names(moveSpell(file, 's3', 0))).toEqual(['Fireball', 'Fire Bolt', 'Shield']);
    expect(names(moveSpell(file, 's1', 99))).toEqual(['Shield', 'Fireball', 'Fire Bolt']);
  });

  it('drops a spell before or after another, and swaps two', () => {
    expect(names(dropSpell(file, 's3', 's1', false))).toEqual(['Fireball', 'Fire Bolt', 'Shield']);
    expect(names(dropSpell(file, 's1', 's2', true))).toEqual(['Shield', 'Fire Bolt', 'Fireball']);
    expect(names(swapSpells(file, 's1', 's3'))).toEqual(['Fireball', 'Shield', 'Fire Bolt']);
  });

  it('makes a card of a library or sheet spell: fresh id, no prepared, only a library link kept', () => {
    const spell = listedSpell(file, { name: 'Bless', level: 1, prepared: true, link: { file: 'x.json', spell: 'y' } });
    expect(spell).toMatchObject({ name: 'Bless', level: 1 });
    expect(spell.id).toMatch(/^spell-/);
    expect(spell.prepared).toBeUndefined();
    expect(spell.link).toBeUndefined();
    expect(listedSpell(file, { name: 'B', level: 1, link: { library: 'B' } }).link).toEqual({ library: 'B' });
  });

  it('updates and removes spells', () => {
    expect(updateSpell(file, 's2', { level: 2 }).spells[1].level).toBe(2);
    expect(names(removeSpell(file, 's2'))).toEqual(['Fire Bolt', 'Fireball']);
  });

  it('reads drag data and ignores nonsense', () => {
    expect(readSpellDrag(JSON.stringify({ file: 'f.json', spell: file.spells[0] }))?.spell.id).toBe('s1');
    expect(readSpellDrag('nope')).toBeNull();
    expect(readSpellDrag(JSON.stringify({ file: 'f.json' }))).toBeNull();
  });

  it('remembers a spell moved into another file once', () => {
    markSpellMovedOut('f.json', 's1');
    expect(takeSpellMovedOut('f.json', 's1')).toBe(true);
    expect(takeSpellMovedOut('f.json', 's1')).toBe(false);
  });
});
