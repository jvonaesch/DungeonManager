import { describe, expect, it } from 'vitest';
import { pickedItem } from './equipmentPicker';
import type { Open5eDoc, Open5eDocument, Open5eHit } from './open5eApi';
import { describeOpen5eItem, open5eCreature, open5eCreatureKind, open5eItem } from './open5eContent';

const mm: Open5eDocument = { key: 'a5e-mm', name: 'Monstrous Menagerie', system: 'a5e', publisher: 'en-publishing' };
const hit = (category: Open5eHit['category'], doc: Record<string, unknown>): Open5eHit => ({
  key: 'k',
  name: String(doc.name),
  category,
  doc: { key: 'k', ...doc } as Open5eDoc,
  document: mm,
});

const attack = (extra: Record<string, unknown>) => ({
  attack_type: 'WEAPON',
  damage_bonus: null,
  damage_die_count: 1,
  damage_die_type: 'D6',
  damage_type: { key: 'slashing', name: 'Slashing' },
  extra_damage_die_count: null,
  extra_damage_die_type: null,
  extra_damage_type: null,
  long_range: null,
  range: null,
  reach: 5,
  to_hit_mod: 4,
  ...extra,
});

// Shaped like the Open5e v2 creature answer (goblin and ancient dragon examples of the Open5e API tests).
const goblin = {
  name: 'Goblin Scout',
  ability_scores: { strength: 8, dexterity: 14, constitution: 10, intelligence: 10, wisdom: 8, charisma: 8 },
  alignment: 'neutral evil',
  armor_class: 15,
  challenge_rating: 0.25,
  experience_points: 50,
  hit_dice: '2d6',
  hit_points: 7,
  proficiency_bonus: null,
  darkvision_range: 60,
  passive_perception: 9,
  languages: { as_string: 'Common, Goblin' },
  resistances_and_immunities: { damage_immunities_display: 'fire', condition_immunities_display: '' },
  saving_throws: { dexterity: 4 },
  skill_bonuses: { stealth: 6, perception: 0 },
  size: { key: 'small', name: 'Small' },
  type: { key: 'humanoid', name: 'Humanoid' },
  speed: { unit: 'feet', walk: 30, climb: 15 },
  traits: [
    { name: 'Nimble Escape', desc: 'Disengage or Hide as a **bonus action**.' },
    { name: 'Lucky (3/Day)', desc: 'Reroll a d20.' },
  ],
  actions: [
    {
      action_type: 'ACTION',
      name: 'Scimitar',
      desc: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) slashing damage.',
      attacks: [attack({})],
      order_in_statblock: 0,
      usage_limits: null,
      legendary_action_cost: null,
    },
    {
      action_type: 'ACTION',
      name: 'Shortbow',
      desc: 'Ranged Weapon Attack: +4 to hit, range 80/320 ft., one target. Hit: 5 (1d6 + 2) piercing damage. The target is poisoned.',
      attacks: [attack({ reach: null, range: 80, long_range: 320, damage_type: { name: 'Piercing' } })],
      order_in_statblock: 1,
    },
    {
      action_type: 'ACTION',
      name: 'Fire Breath',
      desc: 'Exhales fire.',
      attacks: [],
      usage_limits: { type: 'RECHARGE_ON_ROLL', param: 5 },
      order_in_statblock: 2,
    },
    { action_type: 'LEGENDARY_ACTION', name: 'Wing Attack', desc: 'Beats its wings.', legendary_action_cost: 2 },
    { action_type: 'REACTION', name: 'Parry', desc: 'Adds 2 to its AC.' },
  ],
};

describe('Open5e creatures', () => {
  it('converts a creature into a creature stat sheet', () => {
    const { sheet, description } = open5eCreature(hit('creatures', goblin));
    expect(sheet).toMatchObject({
      kind: 'creature',
      name: 'Goblin Scout',
      race: 'Small humanoid',
      challengeRating: '1/4',
      xp: 50,
      armorClass: 15,
      speed: 30,
      hitDice: '2d6',
      hitPoints: { current: 7, max: 7, temp: 0 },
      abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
      savingThrowProficiencies: ['dex'],
      // Stealth +6 = Dex +2 and twice the proficiency bonus of CR 1/4; Perception 0 is a manual value.
      skills: { stealth: 2 },
      skillOverrides: { perception: 1 },
      proficiencies: [
        'Speed: climb 15 ft.',
        'Senses: Darkvision 60 ft., Passive perception 9',
        'Immunities: fire',
        'Languages: Common, Goblin',
      ],
      attacks: [
        { name: 'Scimitar', toHit: 4, damage: '1d6+2', damageType: 'slashing', notes: 'reach 5 ft' },
        { name: 'Shortbow', toHit: 4, damage: '1d6+2', damageType: 'piercing', notes: 'range 80/320 ft' },
      ],
      resources: [
        { name: 'Lucky', max: 3, used: 0, recharge: 'long' },
        { name: 'Legendary actions', max: 3, used: 0, recharge: 'turn' },
      ],
      notes: 'Alignment: neutral evil\nImported from Open5e: A5e · Monstrous Menagerie.',
    });
    expect(sheet.features.map((f) => [f.name, f.source])).toEqual([
      ['Nimble Escape', 'Trait · A5e · Monstrous Menagerie'],
      ['Lucky (3/Day)', 'Trait · A5e · Monstrous Menagerie'],
      // The shortbow's text says more than the attack row, so it is kept too.
      ['Shortbow', 'Action · A5e · Monstrous Menagerie'],
      ['Fire Breath (Recharge 5–6)', 'Action · A5e · Monstrous Menagerie'],
      ['Parry', 'Reaction · A5e · Monstrous Menagerie'],
      ['Wing Attack (Costs 2 Actions)', 'Legendary action · A5e · Monstrous Menagerie'],
    ]);
    expect(sheet.features[0].description).toBe('Disengage or Hide as a `bonus action`.');
    expect(description.split('\n').slice(0, 3)).toEqual([
      'Small humanoid, neutral evil',
      'AC 15 · HP 7 (2d6) · Speed 30 ft.',
      'STR 8 (-1) · DEX 14 (+2) · CON 10 (+0) · INT 10 (+0) · WIS 8 (-1) · CHA 8 (-1)',
    ]);
    expect(open5eCreatureKind(goblin)).toBe('Small humanoid · CR 1/4');
  });
});

describe('Open5e items', () => {
  it('turns a weapon into an item with its damage and properties', () => {
    const shortsword = {
      name: 'Shortsword',
      category: { name: 'Weapon' },
      cost: '10.00',
      weight: '2.000',
      weight_unit: 'lb',
      desc: 'A short sword.',
      weapon: {
        damage_dice: '1d6',
        damage_type: { name: 'Piercing' },
        is_martial: true,
        properties: [
          { property: { name: 'Finesse' }, detail: null },
          { property: { name: 'Thrown' }, detail: 'range 20/60' },
          { property: { name: 'Vex', type: 'Mastery' }, detail: null },
        ],
      },
    };
    expect(open5eItem(hit('items', shortsword))).toEqual({
      name: 'Shortsword',
      quantity: 1,
      notes: 'Finesse · Thrown (range 20/60) · Mastery: Vex',
      damage: '1d6 piercing',
      cost: '10 gp',
      weight: '2 lb.',
      tags: ['martial weapon', 'finesse', 'thrown', 'mastery: vex'],
      description:
        'Martial weapon · 10 gp · 2 lb.\n1d6 piercing · Finesse · Thrown (range 20/60) · Mastery: Vex\nA short sword.\nA5e · Monstrous Menagerie',
      text: 'A short sword.',
    });
  });

  it('describes armor and shields', () => {
    const splint = {
      name: 'Splint',
      armor: {
        ac_display: '17',
        ac_base: 17,
        category: 'heavy',
        grants_stealth_disadvantage: true,
        strength_score_required: 15,
      },
    };
    expect(open5eItem(hit('items', splint))).toMatchObject({
      armorClass: '17',
      notes: 'Str 15 · Stealth disadvantage',
    });
    expect(describeOpen5eItem(splint)).toBe('Heavy armor');
    expect(open5eItem(hit('items', { name: 'Shield', armor: { ac_base: 2, category: 'shield' } })).armorClass).toBe(
      '+2',
    );
  });

  it('gives magic items their kind and rarity as notes', () => {
    const cloak = {
      name: 'Cloak of Shadows',
      category: { name: 'Wondrous Item' },
      rarity: { name: 'Rare' },
      requires_attunement: true,
      desc: 'You blend in.',
    };
    expect(open5eItem(hit('magicitems', cloak))).toMatchObject({
      notes: 'Wondrous Item, rare (requires attunement)',
      rarity: 'rare',
      description: 'Wondrous Item, rare (requires attunement)\nYou blend in.\nA5e · Monstrous Menagerie',
      text: 'You blend in.',
    });
  });

  it('keeps the text of an Open5e item when it is picked (regression: Forgefire Warhammer lost it)', () => {
    const hammer = {
      name: 'Forgefire Warhammer',
      category: { name: 'Weapon' },
      rarity: { name: 'Rare' },
      desc: 'The head of this weapon is shaped like an anvil.',
      weapon: { damage_dice: '1d8', damage_type: { name: 'Bludgeoning' }, properties: [] },
    };
    const picked = pickedItem(open5eItem(hit('magicitems', hammer)));
    expect(picked.notes).toMatch(/^Weapon, rare/);
    expect(picked.notes).toContain('The head of this weapon is shaped like an anvil.');
  });
});
