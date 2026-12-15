import { describe, expect, it } from 'vitest';
import type { Attack } from '../../types/statSheet';
import { insertAttack, readAttackDrag, withoutAttack } from './attackDrag';

const a = (name: string): Attack => ({ name, toHit: 3, damage: '1d6' });

describe('attack drag', () => {
  it('reads its own data and rejects other text', () => {
    const raw = JSON.stringify({ file: 'x.json', index: 1, attack: a('Bite') });
    expect(readAttackDrag(raw)).toEqual({ file: 'x.json', index: 1, attack: a('Bite') });
    expect(readAttackDrag('nope')).toBeNull();
    expect(readAttackDrag(JSON.stringify({ file: 'x' }))).toBeNull();
  });

  it('inserts before a position or at the end', () => {
    const list = [a('A'), a('B')];
    expect(insertAttack(list, 1, a('C')).map((x) => x.name)).toEqual(['A', 'C', 'B']);
    expect(insertAttack(list, 9, a('C')).map((x) => x.name)).toEqual(['A', 'B', 'C']);
  });

  it('removes the moved attack only while it is unchanged', () => {
    const list = [a('A'), a('B')];
    expect(withoutAttack(list, 1, a('B'))?.map((x) => x.name)).toEqual(['A']);
    expect(withoutAttack(list, 1, a('A'))).toBeNull();
    expect(withoutAttack(list, 5, a('A'))).toBeNull();
  });
});
