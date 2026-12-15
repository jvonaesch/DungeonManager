import { describe, expect, it } from 'vitest';
import { dropTag, readTagDrag } from './tagDrag';

const drag = (item: string, file = 'a.json') => ({ file, label: 'Proficiencies', item });

describe('dropTag', () => {
  const items = ['Common', 'Elvish', 'Dwarvish', 'Lute'];
  it('moves a chip within the list', () => {
    expect(dropTag(items, 2, drag('Common'), 'a.json')).toEqual(['Elvish', 'Dwarvish', 'Common', 'Lute']);
    expect(dropTag(items, -1, drag('Lute'), 'a.json')).toEqual(['Lute', 'Common', 'Elvish', 'Dwarvish']);
    expect(dropTag(items, 3, drag('Elvish'), 'a.json')).toEqual(['Common', 'Dwarvish', 'Lute', 'Elvish']);
  });
  it('changes nothing when the chip stays where it is', () => {
    expect(dropTag(items, 0, drag('Common'), 'a.json')).toBeNull();
    expect(dropTag(items, 0, drag('Elvish'), 'a.json')).toBeNull();
  });
  it('copies a chip from another sheet unless it is there already', () => {
    expect(dropTag(items, 0, drag('Thieves tools', 'b.json'), 'a.json')).toEqual([
      'Common',
      'Thieves tools',
      'Elvish',
      'Dwarvish',
      'Lute',
    ]);
    expect(dropTag(items, 0, drag('Lute', 'b.json'), 'a.json')).toBeNull();
  });
});

describe('readTagDrag', () => {
  it('reads what was dragged and rejects anything else', () => {
    expect(readTagDrag(JSON.stringify(drag('Lute')))).toEqual(drag('Lute'));
    expect(readTagDrag('nope')).toBeNull();
    expect(readTagDrag('{"file":1}')).toBeNull();
  });
});
