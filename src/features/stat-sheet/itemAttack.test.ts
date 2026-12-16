import { describe, expect, it } from 'vitest';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import {
  attackAbility,
  matchingProficiency,
  hasMartialWeapons,
  hasSpellAttackDamage,
  spellAttack,
  hasAttackDamage,
  isProficientWith,
  itemAttack,
  parseItemDamage,
} from './itemAttack';

const fighter: StatSheet = {
  ...newStatSheet('Brom'),
  abilities: { str: 16, dex: 14, con: 10, int: 10, wis: 10, cha: 10 },
  proficiencyBonus: 3,
  proficiencies: ['Light armor', 'Martial Weapons', 'Longswords'],
};

describe('proficiency from tags and names', () => {
  it('matches a tag or the name against the proficiency list', () => {
    expect(isProficientWith(fighter.proficiencies, { name: 'Battleaxe', tags: ['martial'] })).toBe(true);
    expect(isProficientWith(fighter.proficiencies, { name: 'Battleaxe', tags: ['martial melee weapon'] })).toBe(true);
    expect(isProficientWith(fighter.proficiencies, { name: 'Longsword' })).toBe(true);
    expect(isProficientWith(fighter.proficiencies, { name: 'Dagger', tags: ['simple melee weapon'] })).toBe(false);
    // A generic word alone is no match.
    expect(isProficientWith(['Simple Weapons'], { name: 'Club', tags: ['weapon'] })).toBe(false);
    expect(isProficientWith([], { name: 'Club' })).toBe(false);
  });
});

describe('item damage', () => {
  it('reads dice, a flat bonus and the type', () => {
    expect(parseItemDamage('1d8 slashing')).toEqual({ dice: '1d8', type: 'slashing' });
    expect(parseItemDamage('2d6+1 Fire')).toEqual({ dice: '2d6+1', type: 'fire' });
    expect(parseItemDamage('d4')).toEqual({ dice: 'd4' });
    expect(parseItemDamage('  ')).toBeNull();
    expect(hasAttackDamage({ name: 'Rope' })).toBe(false);
  });
});

describe('attack from an item', () => {
  it('uses Strength, adds proficiency and the modifier to damage', () => {
    const made = itemAttack(fighter, { name: 'Battleaxe', damage: '1d8 slashing', tags: ['martial'] })!;
    expect(made.proficient).toBe(true);
    expect(made.attack).toEqual({ name: 'Battleaxe', toHit: 6, damage: '1d8+3', damageType: 'slashing' });
  });

  it('leaves the proficiency bonus out when not proficient, or follows an explicit answer', () => {
    const club = { name: 'Club', damage: '1d4 bludgeoning', tags: ['simple'] };
    const rogue = { ...fighter, proficiencies: ['Light armor', 'Rapiers'] };
    expect(itemAttack(rogue, club)!.attack.toHit).toBe(3);
    expect(itemAttack(rogue, club)!.proficient).toBe(false);
    expect(itemAttack(rogue, club, true)!.attack.toHit).toBe(6);
  });

  it('uses Dexterity for ranged and the better ability for finesse weapons', () => {
    expect(attackAbility(fighter, { name: 'Longbow', range: '150/600' })).toBe('dex');
    expect(attackAbility(fighter, { name: 'Rapier', notes: 'Finesse' })).toBe('str');
    expect(attackAbility({ abilities: { ...fighter.abilities, dex: 18 } }, { name: 'Rapier', notes: 'Finesse' })).toBe(
      'dex',
    );
    // The finesse tag counts like the property in the notes.
    const nimble = { abilities: { ...fighter.abilities, dex: 18 } };
    expect(attackAbility(nimble, { name: 'Shortsword', tags: ['martial weapon', 'finesse'] })).toBe('dex');
    expect(attackAbility(nimble, { name: 'Shortsword', tags: ['martial weapon'] })).toBe('str');
    expect(attackAbility(fighter, { name: 'Maul' })).toBe('str');
  });

  it('is nothing without a damage text', () => {
    expect(itemAttack(fighter, { name: 'Rope' })).toBeNull();
  });

  it('keeps no modifier on the damage when it is +0', () => {
    const plain = { ...fighter, abilities: { ...fighter.abilities, str: 10 } };
    expect(itemAttack(plain, { name: 'Dagger', damage: '1d4 piercing' })!.attack.damage).toBe('1d4');
  });
});

describe('martial weapons', () => {
  it('makes every weapon proficient', () => {
    expect(hasMartialWeapons(['Light armor', 'Martial Weapons'])).toBe(true);
    expect(hasMartialWeapons(['Simple Weapons', 'Longswords'])).toBe(false);
    const club = { name: 'Odd Blade', damage: '1d6 slashing' };
    expect(itemAttack(fighter, club)?.proficient).toBe(true);
    expect(itemAttack(fighter, club)?.attack.toHit).toBe(3 + 3);
    expect(itemAttack({ ...fighter, proficiencies: [] }, club)?.proficient).toBe(false);
  });
});

describe('spell attacks', () => {
  const wizard: StatSheet = {
    ...newStatSheet('Mira'),
    abilities: { str: 8, dex: 14, con: 10, int: 18, wis: 10, cha: 10 },
    proficiencyBonus: 3,
    spellcasting: { ability: 'int', slots: [], spells: [] },
  };
  it('uses the spell attack bonus and the damage of the spell', () => {
    expect(spellAttack(wizard, { name: 'Fire Bolt', damage: '2d10 fire' })).toEqual({
      name: 'Fire Bolt',
      toHit: 7,
      damage: '2d10',
      damageType: 'fire',
    });
  });
  it('needs spellcasting and a damage text', () => {
    expect(spellAttack(wizard, { name: 'Light' })).toBeNull();
    expect(spellAttack(fighter, { name: 'Fire Bolt', damage: '1d10' })).toBeNull();
    expect(hasSpellAttackDamage(wizard, { damage: '8d6' })).toBe(true);
    expect(hasSpellAttackDamage(wizard, {})).toBe(false);
  });
});

describe('matching proficiency', () => {
  it('names the proficiency that was found, as written on the sheet', () => {
    expect(matchingProficiency(fighter.proficiencies, { name: 'Longsword' })).toBe('Longswords');
    expect(matchingProficiency(['Simple Weapons'], { name: 'Club', tags: ['simple'] })).toBe('Simple Weapons');
    expect(matchingProficiency([], { name: 'Club' })).toBeUndefined();
    const odd = { name: 'Odd Blade', damage: '1d6 slashing' };
    expect(itemAttack(fighter, odd)?.matched).toBe('Martial Weapons');
    expect(itemAttack({ ...fighter, proficiencies: [] }, odd)?.matched).toBeUndefined();
  });
});
