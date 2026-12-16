import { afterEach, describe, expect, it, vi } from 'vitest';
import { statSheetSchema } from '../../types/statSheet';
import { clearSrdCache, creatureKind, formatChallengeRating, type SrdDoc } from './srdApi';
import {
  creatureText,
  hasMoreText,
  toCreatureSheet,
  legendaryActionCount,
  usageText,
  withSpellDocs,
} from './srdCreatures';

// Shortened answers of the D&D 5e API (SRD 5.1 / 5.2, CC BY 4.0).
const goblin2014: SrdDoc = {
  index: 'goblin',
  name: 'Goblin',
  url: '/api/2014/monsters/goblin',
  size: 'Small',
  type: 'humanoid',
  subtype: 'goblinoid',
  alignment: 'neutral evil',
  armor_class: [{ type: 'armor', value: 15 }],
  hit_points: 7,
  hit_dice: '2d6',
  hit_points_roll: '2d6',
  speed: { walk: '30 ft.' },
  strength: 8,
  dexterity: 14,
  constitution: 10,
  intelligence: 10,
  wisdom: 8,
  charisma: 8,
  proficiencies: [{ value: 6, proficiency: { index: 'skill-stealth', name: 'Skill: Stealth' } }],
  damage_vulnerabilities: [],
  damage_resistances: [],
  damage_immunities: [],
  condition_immunities: [],
  senses: { darkvision: '60 ft.', passive_perception: 9 },
  languages: 'Common, Goblin',
  challenge_rating: 0.25,
  proficiency_bonus: 2,
  xp: 50,
  special_abilities: [
    { name: 'Nimble Escape', desc: 'The goblin can take the Disengage or Hide action as a bonus action.' },
  ],
  actions: [
    {
      name: 'Scimitar',
      desc: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) slashing damage.',
      attack_bonus: 4,
      damage: [{ damage_type: { index: 'slashing', name: 'Slashing' }, damage_dice: '1d6+2' }],
    },
  ],
  legendary_actions: [],
  reactions: [],
};

const lich2024: SrdDoc = {
  index: 'lich',
  name: 'Lich',
  url: '/api/2024/monsters/lich',
  size: 'Medium',
  type: 'undead',
  alignment: 'neutral evil',
  armor_class: [{ value: 20, armor: [] }],
  hit_points: 315,
  hit_dice: '42d8',
  hit_points_roll: '42d8+126',
  speed: { walk: '30 ft.' },
  strength: 11,
  dexterity: 16,
  constitution: 16,
  intelligence: 21,
  wisdom: 14,
  charisma: 16,
  proficiencies: [
    { value: 10, proficiency: { index: 'saving-throw-con', name: 'Saving Throw: CON' } },
    { value: 19, proficiency: { index: 'skill-arcana', name: 'Skill: Arcana' } },
    { value: 9, proficiency: { index: 'skill-perception', name: 'Skill: Perception' } },
  ],
  damage_immunities: ['necrotic', 'poison'],
  condition_immunities: [{ index: 'charmed', name: 'Charmed' }],
  senses: { truesight: '120 ft.', passive_perception: 19 },
  languages: 'All',
  challenge_rating: 21,
  proficiency_bonus: 7,
  xp: 33000,
  special_abilities: [
    {
      name: 'Legendary Resistance',
      usage: { type: 'per day', times: 4, times_in_lair: 5, rest_types: [] },
      desc: 'If the lich fails a saving throw, it can choose to succeed instead.',
    },
  ],
  actions: [
    { name: 'Multiattack', desc: 'The lich makes three attacks.', damage: [] },
    {
      name: 'Paralyzing Touch',
      desc: 'Melee Attack Roll: +12, reach 5 ft. Hit: 15 (3d6 + 5) Cold damage, and the target has the Paralyzed condition.',
      attack_bonus: 12,
      damage: [{ damage_type: { name: 'Cold' }, damage_dice: '3d6+5' }],
    },
    {
      name: 'Spellcasting',
      desc: 'The lich casts one of the following spells (spell save DC 20):',
      damage: [],
      spellcasting: {
        ability: { index: 'int' },
        dc: 20,
        spells: [
          { name: 'Mage Hand', level: 0, usage: { type: 'at will' } },
          { name: 'Fireball', level: 5, usage: { type: 'at will' } },
          { name: 'Power Word Kill', level: 9, usage: { type: 'per day', times: 1 } },
        ],
      },
    },
  ],
  bonus_actions: [],
  reactions: [{ name: 'Protective Magic', desc: 'The lich casts Counterspell or Shield.', damage: [] }],
  legendary_actions: [
    {
      name: 'Deathly Teleport',
      desc: 'The lich teleports up to 60 feet.',
      damage: [{ damage_type: { name: 'Necrotic' }, damage_dice: '2d10' }],
    },
  ],
};

const dragon2014: SrdDoc = {
  index: 'adult-red-dragon',
  name: 'Adult Red Dragon',
  url: '/api/2014/monsters/adult-red-dragon',
  size: 'Huge',
  type: 'dragon',
  armor_class: [{ type: 'natural', value: 19 }],
  hit_points: 256,
  speed: { walk: '40 ft.', climb: '40 ft.', fly: '80 ft.' },
  strength: 27,
  dexterity: 10,
  constitution: 25,
  intelligence: 16,
  wisdom: 13,
  charisma: 21,
  proficiencies: [{ value: 10, proficiency: { index: 'skill-perception', name: 'Skill: Perception' } }],
  challenge_rating: 17,
  proficiency_bonus: 6,
  xp: 18000,
  special_abilities: [
    {
      name: 'Spellcasting',
      desc: 'An 18th-level spellcaster.',
      spellcasting: {
        ability: { index: 'int' },
        slots: { '1': 4, '2': 3, '9': 1 },
        spells: [{ name: 'Magic Missile', level: 1 }],
      },
    },
  ],
  actions: [
    {
      name: 'Bite',
      desc: 'Melee Weapon Attack: +14 to hit, reach 10 ft., one target. Hit: 19 (2d10 + 8) piercing damage plus 7 (2d6) fire damage.',
      attack_bonus: 14,
      damage: [
        { damage_type: { name: 'Piercing' }, damage_dice: '2d10+8' },
        { damage_type: { name: 'Fire' }, damage_dice: '2d6' },
      ],
    },
    {
      name: 'Fire Breath',
      usage: { type: 'recharge on roll', dice: '1d6', min_value: 5 },
      desc: 'The dragon exhales fire in a 60-foot cone.',
      dc: { dc_type: { index: 'dex' }, dc_value: 21 },
      damage: [{ damage_type: { name: 'Fire' }, damage_dice: '18d6' }],
    },
  ],
};

describe('legendary action counts', () => {
  it('reads the count from the text, as a digit or written out', () => {
    expect(legendaryActionCount('The dragon can take 3 legendary actions, choosing from the options below.')).toBe(3);
    expect(legendaryActionCount('', 'The lich can take two legendary actions.')).toBe(2);
    expect(legendaryActionCount('Nothing about it.')).toBeNull();
  });

  it('adds a per-turn resource with the count found in the text', () => {
    const doc: SrdDoc = {
      ...goblin2014,
      legendary_actions: [{ name: 'Tail', desc: 'It can take 2 legendary actions.' }],
    };
    expect(toCreatureSheet('2014', doc).resources).toEqual([
      { name: 'Legendary actions', max: 2, used: 0, recharge: 'turn' },
    ]);
  });
});

describe('SRD creature spells', () => {
  afterEach(() => clearSrdCache());

  const caster: SrdDoc = {
    index: 'mage',
    name: 'Mage',
    url: '/api/2014/monsters/mage',
    special_abilities: [
      {
        name: 'Spellcasting',
        spellcasting: {
          ability: { index: 'int' },
          slots: { '1': 4 },
          spells: [
            { name: 'Magic Missile', level: 1, url: '/api/2014/spells/magic-missile' },
            { name: 'Mage Hand', level: 0, url: '/api/2014/spells/mage-hand', usage: { type: 'at will' } },
          ],
        },
      },
    ],
  };
  const answers: Record<string, unknown> = {
    '/api/2014/spells/magic-missile': {
      index: 'magic-missile',
      name: 'Magic Missile',
      url: '/api/2014/spells/magic-missile',
      level: 1,
      school: { name: 'Evocation' },
      casting_time: '1 action',
      range: '120 feet',
      components: ['V', 'S'],
      duration: 'Instantaneous',
      desc: ['You create three glowing darts of magical force.'],
    },
  };

  it('fetches one request per spell and gives each spell its text, keeping the usage line', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      const doc = answers[url.replace('https://www.dnd5eapi.co', '')];
      return doc ? ({ ok: true, json: async () => doc } as Response) : ({ ok: false, status: 404 } as Response);
    });
    const doc = await withSpellDocs(caster, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const spells = toCreatureSheet('2014', doc).spellcasting!.spells;
    expect(spells[0]).toMatchObject({ name: 'Magic Missile', level: 1, castingTime: '1 action', range: '120 feet' });
    expect(spells[0].description).toContain('three glowing darts');
    // A spell that cannot be fetched keeps what the creature says about it.
    expect(spells[1]).toMatchObject({ name: 'Mage Hand', level: 0, description: 'At will' });
  });
});

describe('SRD creatures', () => {
  it('formats challenge ratings and the kind line', () => {
    expect(formatChallengeRating(0.125)).toBe('1/8');
    expect(formatChallengeRating(0.25)).toBe('1/4');
    expect(formatChallengeRating(0.5)).toBe('1/2');
    expect(formatChallengeRating(0)).toBe('0');
    expect(formatChallengeRating(17)).toBe('17');
    expect(creatureKind(goblin2014)).toBe('Small humanoid (goblinoid) · CR 1/4');
    expect(creatureKind(lich2024)).toBe('Medium undead · CR 21');
  });

  it('describes usage limits', () => {
    expect(usageText({ type: 'per day', times: 3 })).toBe(' (3/Day)');
    expect(usageText({ type: 'recharge on roll', dice: '1d6', min_value: 5 })).toBe(' (Recharge 5–6)');
    expect(usageText({ type: 'recharge on roll', dice: '1d6', min_value: 6 })).toBe(' (Recharge 6)');
    expect(usageText({ type: 'recharge after rest', rest_types: ['short', 'long'] })).toBe(
      ' (Recharges after a Short or Long Rest)',
    );
    expect(usageText(undefined)).toBe('');
  });

  it('converts a 2014 creature into a valid creature sheet', () => {
    const sheet = toCreatureSheet('2014', goblin2014);
    expect(statSheetSchema.safeParse(sheet).success).toBe(true);
    expect(sheet).toMatchObject({
      kind: 'creature',
      name: 'Goblin',
      race: 'Small humanoid (goblinoid)',
      challengeRating: '1/4',
      xp: 50,
      armorClass: 15,
      speed: 30,
      hitPoints: { current: 7, max: 7, temp: 0 },
      hitDice: '2d6',
      proficiencyBonus: 2,
      abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
      // +6 Stealth = Dex +2 plus twice the proficiency bonus: expertise.
      skills: { stealth: 2 },
      proficiencies: ['Senses: Darkvision 60 ft., Passive perception 9', 'Languages: Common, Goblin'],
      attacks: [{ name: 'Scimitar', toHit: 4, damage: '1d6+2', damageType: 'slashing', notes: 'reach 5 ft' }],
      features: [{ name: 'Nimble Escape', source: 'Trait · SRD 5.1' }],
    });
    expect(sheet.notes).toContain('Imported from the SRD 5.1');
    expect(sheet.spellcasting).toBeUndefined();
  });

  it('converts saves, skills, spells, usage and legendary actions of a 2024 creature', () => {
    const sheet = toCreatureSheet('2024', lich2024);
    expect(statSheetSchema.safeParse(sheet).success).toBe(true);
    expect(sheet.savingThrowProficiencies).toEqual(['con']);
    // Arcana +19 = Int +5 plus twice +7: expertise; Perception +9 = Wis +2 plus +7: proficient.
    expect(sheet.skills).toEqual({ arcana: 2, perception: 1 });
    expect(sheet.attacks).toEqual([
      { name: 'Paralyzing Touch', toHit: 12, damage: '3d6+5', damageType: 'cold', notes: 'reach 5 ft' },
    ]);
    const features = sheet.features.map((f) => `${f.name} | ${f.source}`);
    expect(features).toEqual([
      'Legendary Resistance (4/Day) | Trait · SRD 5.2',
      'Multiattack | Action · SRD 5.2',
      // The paralysis is more than the attack row can hold, so the text is kept as a feature.
      'Paralyzing Touch | Action · SRD 5.2',
      'Spellcasting | Action · SRD 5.2',
      'Protective Magic | Reaction · SRD 5.2',
      'Deathly Teleport | Legendary action · SRD 5.2',
    ]);
    expect(sheet.spellcasting).toEqual({
      ability: 'int',
      slots: [],
      spells: [
        { name: 'Mage Hand', level: 0, description: 'At will' },
        { name: 'Fireball', level: 5, description: 'At will' },
        { name: 'Power Word Kill', level: 9, description: '1/Day' },
      ],
    });
    expect(sheet.resources).toEqual([
      { name: 'Legendary Resistance', max: 4, used: 0, recharge: 'long' },
      { name: 'Power Word Kill', max: 1, used: 0, recharge: 'long' },
      // No text names the count: the usual 3, back at the start of its turn.
      { name: 'Legendary actions', max: 3, used: 0, recharge: 'turn' },
    ]);
    expect(sheet.proficiencies).toContain('Immunities: necrotic; poison');
    expect(sheet.proficiencies).toContain('Condition immunities: Charmed');
  });

  it('keeps slots, other speeds, extra damage and recharge abilities', () => {
    const sheet = toCreatureSheet('2014', dragon2014);
    expect(statSheetSchema.safeParse(sheet).success).toBe(true);
    expect(sheet.speed).toBe(40);
    expect(sheet.proficiencies[0]).toBe('Speed: climb 40 ft., fly 80 ft.');
    // +10 Perception = Wis +1 plus 9: neither proficient (+7) nor expertise (+13), so a manual value.
    expect(sheet.skillOverrides).toEqual({ perception: 9 });
    expect(sheet.spellcasting?.slots).toEqual([
      { level: 1, max: 4, used: 0 },
      { level: 2, max: 3, used: 0 },
      { level: 9, max: 1, used: 0 },
    ]);
    expect(sheet.attacks[0]).toEqual({
      name: 'Bite',
      toHit: 14,
      damage: '2d10+8',
      damageType: 'piercing',
      notes: 'reach 10 ft · +2d6 fire',
    });
    expect(sheet.features.map((f) => f.name)).toContain('Fire Breath (Recharge 5–6)');
    expect(sheet.resources).toBeUndefined();
  });

  it('tells attacks with extra effects apart', () => {
    expect(hasMoreText({ desc: 'Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Slashing damage.' })).toBe(false);
    expect(hasMoreText({ desc: 'Hit: 5 (1d6 + 2) Slashing damage, plus 2 (1d4) if the roll had Advantage.' })).toBe(
      true,
    );
    expect(hasMoreText({ desc: 'Hit: 10 (3d6) cold damage. The target must succeed on a DC 18 save.' })).toBe(true);
  });

  it('writes a readable stat block', () => {
    const text = creatureText('2014', goblin2014);
    expect(text.split('\n').slice(0, 3)).toEqual([
      'Small humanoid (goblinoid) · CR 1/4, neutral evil',
      'AC 15 · HP 7 (2d6) · Speed 30 ft.',
      'STR 8 (-1) · DEX 14 (+2) · CON 10 (+0) · INT 10 (+0) · WIS 8 (-1) · CHA 8 (-1)',
    ]);
    expect(text).toContain('Scimitar: +4 to hit, 1d6+2 slashing');
  });
});
