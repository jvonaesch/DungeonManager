import { describe, expect, it } from 'vitest';
import { newStatSheet } from '../../types/statSheet';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE } from '../cards/cardEdits';
import { ATTACK_DRAG_TYPE } from './attackDrag';
import { addThingsToSheet, sheetKinds } from './sheetDrop';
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
