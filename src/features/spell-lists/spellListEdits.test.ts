import { describe, expect, it } from 'vitest';
import { newSpellLists, type SpellLists } from '../../types/spellLists';
import {
  addList,
  addSpell,
  copyList,
  dropList,
  insertSpells,
  listedSpell,
  moveSpell,
  placeSpell,
  readListDrag,
  readSpellDrag,
  removeList,
  removeSpell,
  swapLists,
  swapSpells,
  takeSpellMovedOut,
  markSpellMovedOut,
  updateSpell,
} from './spellListEdits';

const file: SpellLists = {
  ...newSpellLists('Spells'),
  lists: [
    {
      id: 'a',
      name: 'Wizard',
      spells: [
        { id: 's1', name: 'Fire Bolt', level: 0 },
        { id: 's2', name: 'Shield', level: 1 },
        { id: 's3', name: 'Fireball', level: 3 },
      ],
    },
    { id: 'b', name: 'Cleric', spells: [{ id: 's4', name: 'Bless', level: 1 }] },
  ],
};
const names = (f: SpellLists, list: string) => f.lists.find((l) => l.id === list)!.spells.map((s) => s.name);

describe('spell list edits', () => {
  it('adds a list and an empty spell with unique ids', () => {
    const next = addList(file);
    expect(next.lists).toHaveLength(3);
    const { file: withSpell, spellId } = addSpell(file, 'b');
    expect(names(withSpell, 'b')).toEqual(['Bless', '']);
    expect(file.lists[1].spells.map((s) => s.id)).not.toContain(spellId);
  });

  it('moves a spell up or down and clamps at the ends', () => {
    expect(names(moveSpell(file, 'a', 's2', -1), 'a')).toEqual(['Shield', 'Fire Bolt', 'Fireball']);
    expect(names(moveSpell(file, 'a', 's1', -1), 'a')).toEqual(names(file, 'a'));
    expect(names(moveSpell(file, 'a', 's3', 1), 'a')).toEqual(names(file, 'a'));
  });

  it('places a spell into a gap of the same or another list', () => {
    expect(names(placeSpell(file, 's1', 'a', 3), 'a')).toEqual(['Shield', 'Fireball', 'Fire Bolt']);
    const moved = placeSpell(file, 's2', 'b', 0);
    expect(names(moved, 'a')).toEqual(['Fire Bolt', 'Fireball']);
    expect(names(moved, 'b')).toEqual(['Shield', 'Bless']);
  });

  it('swaps spells across lists and lists with each other', () => {
    const swapped = swapSpells(file, 's1', 's4');
    expect(names(swapped, 'a')[0]).toBe('Bless');
    expect(names(swapped, 'b')).toEqual(['Fire Bolt']);
    expect(swapLists(file, 'a', 'b').lists.map((l) => l.id)).toEqual(['b', 'a']);
  });

  it('drops a list before or after another', () => {
    expect(dropList(file, 'b', 'a', false).lists.map((l) => l.id)).toEqual(['b', 'a']);
    expect(dropList(file, 'a', 'b', true).lists.map((l) => l.id)).toEqual(['b', 'a']);
  });

  it('inserts spells from another file with fresh ids where they clash', () => {
    const next = insertSpells(file, 'b', [{ id: 's1', name: 'Other', level: 2 }], 0);
    const ids = next.lists.flatMap((l) => l.spells.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(names(next, 'b')).toEqual(['Other', 'Bless']);
  });

  it('copies a list with fresh spell ids', () => {
    const copy = copyList(file, file.lists[0]);
    expect(copy.id).not.toBe('a');
    expect(copy.spells.map((s) => s.id)).not.toContain('s1');
    expect(copy.spells.map((s) => s.name)).toEqual(names(file, 'a'));
  });

  it('makes a listed spell of a library spell without keeping a foreign id', () => {
    const spell = listedSpell(file, { name: 'Light', level: 0, school: 'Evocation' });
    expect(spell.id).toMatch(/^spell-/);
    expect(spell.school).toBe('Evocation');
  });

  it('updates and removes spells and lists', () => {
    expect(updateSpell(file, 'a', 's2', { level: 2 }).lists[0].spells[1].level).toBe(2);
    expect(names(removeSpell(file, 'a', 's2'), 'a')).toEqual(['Fire Bolt', 'Fireball']);
    expect(removeList(file, 'a').lists.map((l) => l.id)).toEqual(['b']);
  });

  it('reads drag data and ignores nonsense', () => {
    expect(readSpellDrag(JSON.stringify({ file: 'f.json', list: 'a', spell: file.lists[0].spells[0] }))?.spell.id).toBe(
      's1',
    );
    expect(readSpellDrag('nope')).toBeNull();
    expect(readListDrag(JSON.stringify({ file: 'f.json', list: file.lists[0] }))?.list.id).toBe('a');
    expect(readListDrag(JSON.stringify({ file: 'f.json' }))).toBeNull();
  });

  it('remembers a spell moved into another file once', () => {
    markSpellMovedOut('f.json', 's1');
    expect(takeSpellMovedOut('f.json', 's1')).toBe(true);
    expect(takeSpellMovedOut('f.json', 's1')).toBe(false);
  });
});
