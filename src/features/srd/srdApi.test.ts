import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SRD_API,
  clearSrdCache,
  cleanText,
  describeDoc,
  filterCategory,
  findPack,
  listCategory,
  listHits,
  searchScope,
  searchRefs,
  srdGet,
  toFeature,
  toItem,
  toSpell,
  unavailableReason,
  type SrdDoc,
} from './srdApi';

// Shortened answers of the D&D 5e API (SRD 5.1 / 5.2, CC BY 4.0).
const grappler2014: SrdDoc = {
  index: 'grappler',
  name: 'Grappler',
  url: '/api/2014/feats/grappler',
  prerequisites: [{ ability_score: { index: 'str', name: 'STR' }, minimum_score: 13 }],
  desc: [
    'You’ve developed the skills necessary…',
    '- You have advantage on attack rolls against a creature you are grappling.',
  ],
};

const grappler2024: SrdDoc = {
  index: 'grappler',
  name: 'Grappler',
  url: '/api/2024/feats/grappler',
  type: 'general',
  prerequisites: { minimum_level: 4 },
  prerequisite_options: { desc: 'Strength or Dexterity 13+' },
  description: 'You gain the following benefits.\n**Punch and Grab.** When you hit…\n  **Fast Wrestler.** You don’t…',
};

const asi2024: SrdDoc = {
  index: 'ability-score-improvement',
  name: 'Ability Score Improvement',
  url: '/api/2024/feats/ability-score-improvement',
  type: 'general',
  prerequisites: { minimum_level: 4 },
  description: 'Increase one ability score of your choice by 2.',
  repeatable: 'You can take this feat more than once.',
};

const agonizingBlast: SrdDoc = {
  index: 'eldritch-invocation-agonizing-blast',
  name: 'Eldritch Invocation: Agonizing Blast',
  url: '/api/2014/features/eldritch-invocation-agonizing-blast',
  class: { index: 'warlock', name: 'Warlock' },
  level: 2,
  prerequisites: [{ type: 'spell', spell: '/api/2014/spells/eldritch-blast' }],
  desc: ['When you cast eldritch blast, add your Charisma modifier to the damage it deals on a hit.'],
};

const thirstingBlade: SrdDoc = {
  index: 'eldritch-invocation-thirsting-blade',
  name: 'Eldritch Invocation: Thirsting Blade',
  url: '/api/2014/features/eldritch-invocation-thirsting-blade',
  prerequisites: [
    { type: 'level', level: 5 },
    { type: 'feature', feature: '/api/2014/features/pact-of-the-blade' },
  ],
  desc: ['You can attack with your pact weapon twice.'],
};

const frenzy2014: SrdDoc = {
  index: 'frenzy',
  name: 'Frenzy',
  url: '/api/2014/features/frenzy',
  class: { index: 'barbarian', name: 'Barbarian' },
  subclass: { index: 'berserker', name: 'Berserker' },
  level: 3,
  desc: ['You can go into a frenzy when you rage.'],
};

const rage2024: SrdDoc = {
  index: 'barbarian-rage',
  name: 'Rage',
  url: '/api/2024/features/barbarian-rage',
  class: { index: 'barbarian', name: 'Barbarian' },
  level: { index: 'barbarian-1', name: 'Barbarian 1' },
  description: 'You can imbue yourself with a primal power called Rage.\n  **Damage Resistance.** You have Resistance…',
};

const fireball2014: SrdDoc = {
  index: 'fireball',
  name: 'Fireball',
  url: '/api/2014/spells/fireball',
  level: 3,
  school: { index: 'evocation', name: 'Evocation' },
  casting_time: '1 action',
  range: '150 feet',
  components: ['V', 'S', 'M'],
  material: 'A tiny ball of bat guano and sulfur.',
  duration: 'Instantaneous',
  concentration: false,
  ritual: false,
  damage: { damage_at_slot_level: { '3': '8d6', '4': '9d6' } },
  desc: ['A bright streak flashes…'],
  higher_level: ['When you cast this spell using a spell slot of 4th level or higher, the damage increases by 1d6.'],
};

const fireBolt2024: SrdDoc = {
  index: 'fire-bolt',
  name: 'Fire Bolt',
  url: '/api/2024/spells/fire-bolt',
  level: 0,
  school: { index: 'evocation', name: 'Evocation' },
  casting_time: 'Action',
  range: '120 feet',
  components: ['V', 'S'],
  duration: 'Instantaneous',
  concentration: false,
  ritual: false,
  damage: { damage_at_slot_level: { '0': '1d10' } },
  description: 'You hurl a mote of fire.\n  Cantrip Upgrade. The damage increases by 1d10…',
};

const cureWounds2014: SrdDoc = {
  index: 'cure-wounds',
  name: 'Cure Wounds',
  url: '/api/2014/spells/cure-wounds',
  level: 1,
  school: { name: 'Evocation' },
  casting_time: '1 action',
  range: 'Touch',
  components: ['V', 'S'],
  duration: 'Instantaneous',
  heal_at_slot_level: { '1': '1d8 + MOD' },
  desc: ['A creature you touch regains hit points.'],
};

const blessing2024: SrdDoc = {
  index: 'bless',
  name: 'Bless',
  url: '/api/2024/spells/bless',
  level: 1,
  school: { name: 'Enchantment' },
  casting_time: 'Action',
  range: '30 feet',
  components: ['V', 'S', 'M'],
  material: 'a Holy Symbol worth 5+ GP',
  duration: 'up to 1 minute',
  concentration: true,
  ritual: false,
  description: 'You bless up to three creatures.',
};

const acolyte2014: SrdDoc = {
  index: 'acolyte',
  name: 'Acolyte',
  url: '/api/2014/backgrounds/acolyte',
  starting_proficiencies: [
    { index: 'skill-insight', name: 'Skill: Insight', url: '' },
    { index: 'skill-religion', name: 'Skill: Religion', url: '' },
  ],
  feature: { name: 'Shelter of the Faithful', desc: ['As an acolyte, you command the respect…', 'You might also…'] },
};

const acolyte2024: SrdDoc = {
  index: 'acolyte',
  name: 'Acolyte',
  url: '/api/2024/backgrounds/acolyte',
  ability_scores: [
    { index: 'int', name: 'INT', url: '' },
    { index: 'wis', name: 'WIS', url: '' },
    { index: 'cha', name: 'CHA', url: '' },
  ],
  feat: { index: 'magic-initiate', name: 'Magic Initiate', note: 'Cleric', url: '' },
  proficiencies: [
    { index: 'skill-insight', name: 'Skill: Insight', url: '' },
    { index: 'tool-calligraphers-supplies', name: "Tool: Calligrapher's Supplies", url: '' },
  ],
  equipment_options: [{ desc: 'Choose A or B: (A) Holy Symbol, Robe, 8 GP; or (B) 50 GP' }],
};

describe('SRD conversion', () => {
  it('turns a 2014 background into its feature and a 2024 background into a summary', () => {
    expect(toFeature('2014', 'backgrounds', acolyte2014)).toEqual({
      name: 'Shelter of the Faithful',
      description:
        'As an acolyte, you command the respect…\nYou might also…\nBackground skill proficiencies: Insight, Religion',
      source: 'Acolyte background · SRD 5.1',
    });
    expect(describeDoc('2014', 'backgrounds', acolyte2014)).toBe('Background feature: Shelter of the Faithful');
    expect(toFeature('2024', 'backgrounds', acolyte2024)).toEqual({
      name: 'Acolyte',
      description:
        "Ability Scores: INT, WIS, CHA\nFeat: Magic Initiate (Cleric)\nProficiencies: Insight, Calligrapher's Supplies\n" +
        'Equipment: Choose A or B: (A) Holy Symbol, Robe, 8 GP; or (B) 50 GP',
      source: 'Background · SRD 5.2',
    });
    expect(describeDoc('2024', 'backgrounds', acolyte2024)).toBe(
      'Background · INT, WIS, CHA · Magic Initiate (Cleric)',
    );
  });

  it('turns 2014 and 2024 feats into features with prerequisites and the SRD as source', () => {
    expect(toFeature('2014', 'feats', grappler2014)).toEqual({
      name: 'Grappler',
      description:
        'Prerequisite: Strength 13 or higher\nYou’ve developed the skills necessary…\n- You have advantage on attack rolls against a creature you are grappling.',
      source: 'Feat · SRD 5.1',
    });
    expect(toFeature('2024', 'feats', grappler2024)).toEqual({
      name: 'Grappler',
      description:
        'Prerequisite: Level 4+, Strength or Dexterity 13+\nYou gain the following benefits.\nPunch and Grab. When you hit…\nFast Wrestler. You don’t…',
      source: 'General feat · SRD 5.2',
    });
    expect(toFeature('2024', 'feats', asi2024).description).toMatch(
      /\nRepeatable\. You can take this feat more than once\.$/,
    );
    expect(describeDoc('2024', 'feats', grappler2024)).toBe('General feat · Level 4+ · Strength or Dexterity 13+');
  });

  it('names invocations without their prefix and lists their prerequisites', () => {
    expect(toFeature('2014', 'invocations', agonizingBlast)).toEqual({
      name: 'Agonizing Blast',
      description:
        'Prerequisite: Eldritch Blast cantrip\nWhen you cast eldritch blast, add your Charisma modifier to the damage it deals on a hit.',
      source: 'Eldritch invocation · SRD 5.1',
    });
    expect(describeDoc('2014', 'invocations', thirstingBlade)).toBe(
      'Eldritch invocation · 5th level · Pact of the Blade',
    );
  });

  it('uses class, subclass and level of class features as source', () => {
    expect(toFeature('2014', 'class-features', frenzy2014).source).toBe('Barbarian (Berserker) 3 · SRD 5.1');
    expect(toFeature('2024', 'class-features', rage2024)).toEqual({
      name: 'Rage',
      description: 'You can imbue yourself with a primal power called Rage.\nDamage Resistance. You have Resistance…',
      source: 'Barbarian 1 · SRD 5.2',
    });
  });

  it('turns spells into library spells with casting details and base damage', () => {
    expect(toSpell('2014', fireball2014)).toEqual({
      name: 'Fireball',
      level: 3,
      damage: '8d6',
      source: 'SRD 5.1',
      school: 'Evocation',
      castingTime: '1 action',
      range: '150 feet',
      components: 'V, S, M (A tiny ball of bat guano and sulfur.)',
      duration: 'Instantaneous',
      description:
        'A bright streak flashes…\n' +
        'At higher levels. When you cast this spell using a spell slot of 4th level or higher, the damage increases by `dice: 1d6`.',
    });
    const bolt = toSpell('2024', fireBolt2024);
    expect(bolt).toMatchObject({
      name: 'Fire Bolt',
      level: 0,
      damage: '1d10',
      source: 'SRD 5.2',
      castingTime: 'Action',
      components: 'V, S',
    });
    expect(bolt.concentration).toBeUndefined();
    expect(bolt.description).toBe('You hurl a mote of fire.\nCantrip Upgrade. The damage increases by `dice: 1d10`…');
    // "1d8 + MOD" is not a roll the dice roller understands.
    expect(toSpell('2014', cureWounds2014).damage).toBeUndefined();
    expect(toSpell('2024', blessing2024)).toMatchObject({ concentration: true, duration: 'Up to 1 minute' });
    expect(toSpell('2014', { ...fireball2014, duration: 'Concentration, up to 1 hour' })).toMatchObject({
      concentration: true,
      duration: 'Up to 1 hour',
    });
  });

  it('accepts 2014 damage as a list', () => {
    expect(toSpell('2014', { ...fireball2014, damage: [fireball2014.damage] }).damage).toBe('8d6');
  });

  it('cleans description text', () => {
    expect(cleanText(['  a ', '', 'b'])).toBe('a\nb');
    expect(cleanText('**Bold.** text\n   next')).toBe('Bold. text\nnext');
    expect(cleanText(undefined)).toBe('');
  });
});

describe('SRD lists', () => {
  const refs = [
    { index: 'rage', name: 'Rage', url: '/api/2014/features/rage' },
    { index: 'eldritch-invocation-agonizing-blast', name: 'Eldritch Invocation: Agonizing Blast', url: '/x' },
    { index: 'eldritch-invocation-armor-of-shadows', name: 'Eldritch Invocation: Armor of Shadows', url: '/y' },
  ];

  it('splits features into class features and invocations', () => {
    expect(filterCategory('invocations', refs)).toHaveLength(2);
    expect(filterCategory('class-features', refs).map((r) => r.index)).toEqual(['rage']);
  });

  it('searches names without the invocation prefix', () => {
    expect(searchRefs(refs, 'a').map((r) => r.index)).toEqual([
      'eldritch-invocation-agonizing-blast',
      'eldritch-invocation-armor-of-shadows',
      'rage',
    ]);
    expect(searchRefs(refs, 'eldritch')).toEqual([]);
    expect(searchRefs(refs, 'ARMOR shad')).toHaveLength(1);
  });

  it('says that the 2024 data has no invocations yet', () => {
    expect(unavailableReason('2024', 'invocations')).toMatch(/2014/);
    expect(unavailableReason('2014', 'invocations')).toBeNull();
    expect(unavailableReason('2024', 'feats')).toBeNull();
  });

  it('covers every edition and feature category for "all", without 2024 invocations', () => {
    expect(searchScope('all', 'all')).toEqual([
      ['2014', 'feats'],
      ['2014', 'class-features'],
      ['2014', 'invocations'],
      ['2014', 'backgrounds'],
      ['2024', 'feats'],
      ['2024', 'class-features'],
      ['2024', 'backgrounds'],
    ]);
    expect(searchScope('all', 'spells')).toEqual([
      ['2014', 'spells'],
      ['2024', 'spells'],
    ]);
    expect(searchScope('2024', 'invocations')).toEqual([]);
  });
});

describe('srdGet', () => {
  beforeEach(() => clearSrdCache());

  it('fetches from dnd5eapi.co once and caches the answer', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ count: 3, results: refs3 })));
    const refs3 = [
      { index: 'rage', name: 'Rage', url: '/api/2014/features/rage' },
      { index: 'eldritch-invocation-x', name: 'Eldritch Invocation: X', url: '/x' },
    ];
    expect(await listCategory('2014', 'invocations', fetchFn)).toHaveLength(1);
    expect(await listCategory('2014', 'class-features', fetchFn)).toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('https://www.dnd5eapi.co/api/2014/features');
  });

  it('tags each hit with its edition and category', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      const edition = url.includes('2014') ? '2014' : '2024';
      return new Response(
        JSON.stringify({ results: [{ index: 'alert', name: 'Alert', url: `/api/${edition}/feats/alert` }] }),
      );
    });
    const hits = await listHits('all', 'feats', fetchFn);
    expect(hits.map((h) => [h.edition, h.category, h.url])).toEqual([
      ['2014', 'feats', '/api/2014/feats/alert'],
      ['2024', 'feats', '/api/2024/feats/alert'],
    ]);
  });

  it('does not cache failed requests', async () => {
    const fetchFn = vi
      .fn<(url: string) => Promise<Response>>()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('{"ok":1}'));
    await expect(srdGet('/api/2024/feats', fetchFn)).rejects.toThrow('503');
    expect(await srdGet('/api/2024/feats', fetchFn)).toEqual({ ok: 1 });
  });
});

// Shortened equipment answers (SRD 5.1 / 5.2, CC BY 4.0).
const longsword2024: SrdDoc = {
  index: 'longsword',
  name: 'Longsword',
  url: '/api/2024/equipment/longsword',
  equipment_categories: [
    { index: 'martial-melee-weapons', name: 'Martial Melee Weapons' },
    { index: 'weapons', name: 'Weapons' },
  ],
  cost: { quantity: 15, unit: 'gp' },
  damage: { damage_dice: '1d8', damage_type: { name: 'Slashing' } },
  weight: 3,
  properties: [{ index: 'versatile', name: 'Versatile' }],
  mastery: { name: 'Sap' },
  two_handed_damage: { damage_dice: '1d10' },
};

const dagger2014: SrdDoc = {
  index: 'dagger',
  name: 'Dagger',
  url: '/api/2014/equipment/dagger',
  category_range: 'Simple Melee',
  cost: { quantity: 2, unit: 'gp' },
  damage: { damage_dice: '1d4', damage_type: { name: 'Piercing' } },
  range: { normal: 5 },
  weight: 1,
  properties: [
    { index: 'finesse', name: 'Finesse' },
    { index: 'thrown', name: 'Thrown' },
  ],
  throw_range: { normal: 20, long: 60 },
};

const scaleMail2014: SrdDoc = {
  index: 'scale-mail',
  name: 'Scale Mail',
  url: '/api/2014/equipment/scale-mail',
  armor_category: 'Medium',
  armor_class: { base: 14, dex_bonus: true, max_bonus: 2 },
  str_minimum: 0,
  stealth_disadvantage: true,
  weight: 45,
  cost: { quantity: 50, unit: 'gp' },
};

const shield2024: SrdDoc = {
  index: 'shield',
  name: 'Shield',
  url: '/api/2024/equipment/shield',
  equipment_categories: [
    { index: 'armor', name: 'Armor' },
    { index: 'shields', name: 'Shields' },
  ],
  armor_class: { base: 2, dex_bonus: false },
  cost: { quantity: 10, unit: 'gp' },
  weight: 6,
};

const explorers2014: SrdDoc = {
  index: 'explorers-pack',
  name: "Explorer's Pack",
  url: '/api/2014/equipment/explorers-pack',
  gear_category: { index: 'equipment-packs', name: 'Equipment Packs' },
  cost: { quantity: 10, unit: 'gp' },
  contents: [
    { item: { index: 'backpack', name: 'Backpack' }, quantity: 1 },
    { item: { index: 'torch', name: 'Torch' }, quantity: 10 },
  ],
};

const arrows2024: SrdDoc = {
  index: 'arrows',
  name: 'Arrows',
  url: '/api/2024/equipment/arrows',
  equipment_categories: [{ index: 'ammunition', name: 'Ammunition' }],
  cost: { quantity: 1, unit: 'gp' },
  quantity: 20,
  weight: 1,
};

const ring2014: SrdDoc = {
  index: 'ring-of-protection',
  name: 'Ring of Protection',
  url: '/api/2014/magic-items/ring-of-protection',
  rarity: { name: 'Rare' },
  desc: ['Ring, rare (requires attunement)', 'You gain a +1 bonus to AC and saving throws while wearing this ring.'],
};

const ring2024: SrdDoc = {
  index: 'ring-of-protection',
  name: 'Ring of Protection',
  url: '/api/2024/magic-items/ring-of-protection',
  rarity: { name: 'Rare' },
  attunement: true,
  desc: 'Ring  \n You gain a +1 bonus to Armor Class and saving throws while wearing this ring.',
};

describe('SRD equipment', () => {
  it('turns weapons into items with damage and properties as notes', () => {
    expect(toItem('2024', 'equipment', longsword2024)).toEqual({
      name: 'Longsword',
      quantity: 1,
      notes: 'Versatile (1d10) · Mastery: Sap',
      damage: '1d8 slashing',
      cost: '15 gp',
      weight: '3 lb.',
      tags: ['martial melee weapons', 'versatile', 'mastery: sap'],
      description: 'Martial Melee Weapons · 15 gp · 3 lb.\n1d8 slashing · Versatile (1d10) · Mastery: Sap',
    });
    expect(toItem('2014', 'equipment', dagger2014)).toMatchObject({
      damage: '1d4 piercing',
      notes: 'Finesse · Thrown (20/60)',
    });
    expect(describeDoc('2014', 'equipment', dagger2014)).toBe('Simple Melee weapon · 2 gp · 1 lb.');
  });

  it('keeps the prose of an item as text (regression: the description went missing)', () => {
    const rope = {
      ...dagger2014,
      name: 'Rope',
      desc: ['Hempen rope, 50 feet long.'],
      damage: undefined,
      properties: [],
    };
    expect(toItem('2014', 'equipment', rope).text).toBe('Hempen rope, 50 feet long.');
  });

  it('describes armor and shields', () => {
    expect(toItem('2014', 'equipment', scaleMail2014)).toMatchObject({
      armorClass: '14 + Dex (max 2)',
      notes: 'Stealth disadvantage',
    });
    expect(describeDoc('2014', 'equipment', scaleMail2014)).toBe('Medium armor · 50 gp · 45 lb.');
    expect(toItem('2024', 'equipment', shield2024)).toMatchObject({ armorClass: '+2', cost: '10 gp', weight: '6 lb.' });
    expect(describeDoc('2024', 'equipment', shield2024)).toBe('Shields · 10 gp · 6 lb.');
  });

  it('keeps the contents of packs and the quantity of ammunition', () => {
    expect(toItem('2014', 'equipment', explorers2014)).toEqual({
      name: "Explorer's Pack",
      quantity: 1,
      notes: 'Backpack, Torch ×10',
      contents: [
        { name: 'Backpack', quantity: 1 },
        { name: 'Torch', quantity: 10 },
      ],
      cost: '10 gp',
      tags: ['equipment packs'],
      description: 'Equipment Packs · 10 gp\nContains: Backpack, Torch ×10',
    });
    expect(toItem('2024', 'equipment', arrows2024)).toMatchObject({ name: 'Arrows', quantity: 20 });
  });

  it('turns magic items into items with kind and rarity as notes', () => {
    expect(toItem('2014', 'magic-items', ring2014)).toEqual({
      name: 'Ring of Protection',
      quantity: 1,
      notes: 'Ring, rare (requires attunement)',
      rarity: 'rare',
      description:
        'Ring, rare (requires attunement)\nYou gain a +1 bonus to AC and saving throws while wearing this ring.',
      text: 'You gain a +1 bonus to AC and saving throws while wearing this ring.',
    });
    expect(describeDoc('2024', 'magic-items', ring2024)).toBe('Ring, Rare (requires attunement)');
  });

  it('searches equipment and magic items of every edition for "all"', () => {
    expect(searchScope('all', 'all', 'equipment')).toEqual([
      ['2014', 'equipment'],
      ['2014', 'magic-items'],
      ['2024', 'equipment'],
      ['2024', 'magic-items'],
    ]);
  });

  it('looks up a pack by name, 2024 first', async () => {
    clearSrdCache();
    const answers: Record<string, unknown> = {
      '/api/2024/equipment': {
        results: [{ index: 'backpack', name: 'Backpack', url: '/api/2024/equipment/backpack' }],
      },
      '/api/2014/equipment': {
        results: [{ index: 'explorers-pack', name: "Explorer's Pack", url: '/api/2014/equipment/explorers-pack' }],
      },
      '/api/2014/equipment/explorers-pack': explorers2014,
    };
    const fetchFn = vi.fn(async (url: string) => new Response(JSON.stringify(answers[url.slice(SRD_API.length)])));
    expect(await findPack('explorer’s pack', 'all', fetchFn)).toEqual({
      edition: '2014',
      contents: [
        { name: 'Backpack', quantity: 1 },
        { name: 'Torch', quantity: 10 },
      ],
    });
    expect(await findPack('Mystery Pack', 'all', fetchFn)).toBeNull();
  });
});
