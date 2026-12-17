import { describe, expect, it } from 'vitest';
import { newStatSheet } from '../../types/statSheet';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE } from '../cards/cardEdits';
import { ATTACK_DRAG_TYPE } from './attackDrag';
import { addThingsToSheet, insertThingIntoSheet, sheetKinds } from './sheetDrop';
import { TAG_DRAG_TYPE } from './tagDrag';

describe('stat sheet drops', () => {
  it('names the kinds a drag carries', () => {
    expect(sheetKinds([ITEM_DRAG_TYPE, 'text/plain'])).toEqual(['item']);
    expect(sheetKinds([FEATURE_DRAG_TYPE, ATTACK_DRAG_TYPE, TAG_DRAG_TYPE])).toEqual(['feature', 'attack', 'tag']);
    expect(sheetKinds(['text/plain'])).toEqual([]);
  });

  it('puts every kind into its own section', () => {
    const sheet = newStatSheet('Aria');
    const next = addThingsToSheet(
      sheet,
      {
        features: [{ name: 'Rage', description: '' }],
        items: [{ name: 'Sword', quantity: 1 } as never],
        attacks: [{ name: 'Slash', damage: '1d8' } as never],
        tags: [{ file: 'other.json', label: 'Proficiencies', item: 'Thieves tools' }],
      },
      'aria.json',
    );
    expect(next.features.map((f) => f.name)).toContain('Rage');
    expect(next.equipment?.map((i) => i.name)).toEqual(['Sword']);
    expect(next.attacks.map((a) => a.name)).toEqual(['Slash']);
    expect(next.proficiencies).toContain('Thieves tools');
  });

  it('ignores a chip that is in the list already, and chips of other lists', () => {
    const sheet = { ...newStatSheet('Aria'), proficiencies: ['Lute'] };
    const same = addThingsToSheet(
      sheet,
      { tags: [{ file: 'x.json', label: 'Proficiencies', item: 'Lute' }] },
      'a.json',
    );
    expect(same.proficiencies).toEqual(['Lute']);
    const other = addThingsToSheet(
      sheet,
      { tags: [{ file: 'x.json', label: 'Status effects', item: 'Prone' }] },
      'a.json',
    );
    expect(other.proficiencies).toEqual(['Lute']);
  });
});

describe('same name drops', () => {
  const link = { library: 'Darkvision', sync: true };
  it('link an own feature of exactly the same name instead of adding one', () => {
    const sheet = { ...newStatSheet('character'), features: [{ name: 'darkvision ', description: 'mine' }] };
    const next = addThingsToSheet(sheet, { features: [{ name: 'Darkvision', description: '', link }] });
    expect(next.features).toEqual([{ name: 'Darkvision', description: '', link }]);
  });
  it('keep adding when the name differs, the newcomer is not linked or the old one is linked already', () => {
    const sheet = {
      ...newStatSheet('character'),
      features: [{ name: 'Darkvision', description: '', link: { library: 'X' } }],
    };
    expect(
      addThingsToSheet(sheet, { features: [{ name: 'Darkvision', description: '', link }] }).features,
    ).toHaveLength(2);
    const own = { ...newStatSheet('character'), features: [{ name: 'Rage', description: '' }] };
    expect(addThingsToSheet(own, { features: [{ name: 'Rage', description: '' }] }).features).toHaveLength(2);
    expect(addThingsToSheet(own, { features: [{ name: 'Darkvision', description: '', link }] }).features).toHaveLength(
      2,
    );
  });
  it('keep the quantity of a linked item', () => {
    const sheet = { ...newStatSheet('character'), equipment: [{ name: 'Rope', quantity: 3 }] };
    const next = addThingsToSheet(sheet, { items: [{ name: 'Rope', link: { library: 'Rope', sync: true } }] });
    expect(next.equipment).toEqual([{ name: 'Rope', quantity: 3, link: { library: 'Rope', sync: true } }]);
  });
});

describe('things inserted between the rows', () => {
  it('go to the index, and link a same-named own entry in place', () => {
    const sheet = {
      ...newStatSheet('character'),
      features: [
        { name: 'A', description: '' },
        { name: 'B', description: '' },
      ],
    };
    const at = insertThingIntoSheet(sheet, { feature: { name: 'New', description: '' } }, 1);
    expect(at.features.map((f) => f.name)).toEqual(['A', 'New', 'B']);
    const linked = insertThingIntoSheet(sheet, { feature: { name: 'b', description: '', link: { library: 'b' } } }, 0);
    expect(linked.features.map((f) => f.name)).toEqual(['A', 'b']);
  });
  it('insert items and spells', () => {
    const sheet = { ...newStatSheet('character'), equipment: [{ name: 'Rope', quantity: 1 }] };
    expect(insertThingIntoSheet(sheet, { item: { name: 'Torch' } }, 0).equipment?.map((i) => i.name)).toEqual([
      'Torch',
      'Rope',
    ]);
    expect(insertThingIntoSheet(sheet, { spell: { name: 'Bless', level: 1 } }, 0).spellcasting?.spells).toHaveLength(1);
  });
});
