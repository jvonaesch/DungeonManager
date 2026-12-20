import { z } from 'zod';

/** See docs/data/Stat Sheet Format.md */
export const abilitiesSchema = z.object({
  str: z.number(),
  dex: z.number(),
  con: z.number(),
  int: z.number(),
  wis: z.number(),
  cha: z.number(),
});
export type AbilityScores = z.infer<typeof abilitiesSchema>;
export const DEFAULT_ABILITIES: AbilityScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

export const hitPointsSchema = z.object({ current: z.number(), max: z.number(), temp: z.number() });
export type HitPoints = z.infer<typeof hitPointsSchema>;

export const attackSchema = z.looseObject({
  name: z.string(),
  /** Attack roll bonus, e.g. 5 for "+5 to hit". Absent: no attack roll (no button), e.g. a healing action; 0 is a roll. */
  toHit: z.number().optional(),
  /** Dice notation, e.g. "1d8+3". */
  damage: z.string(),
  damageType: z.string().optional(),
  /** A healing action: its roll heals (green button), and it has no attack roll and no damage type. */
  healing: z.boolean().optional(),
  notes: z.string().optional(),
});
export type Attack = z.infer<typeof attackSchema>;

/**
 * Where a feature comes from, like `itemLinkSchema`: a feature of the global or campaign feature library (by name) or a
 * feature card of a Card Index file (`file` and the card's `feature` id). See docs/ui/Feature Links.md
 */
export const featureLinkSchema = z.object({
  /** Name of a feature in the campaign library. */
  library: z.string().optional(),
  /** Name of a feature in the global library, the top of the hierarchy. */
  global: z.string().optional(),
  /** Path (relative to the campaign root) of a Card Index file, with the id of the feature card in it. */
  file: z.string().optional(),
  feature: z.string().optional(),
  /** True: the feature shows the content of its source (name, description, source). Absent: it keeps its own copy. */
  sync: z.boolean().optional(),
});
export type FeatureLink = z.infer<typeof featureLinkSchema>;

export const featureSchema = z.looseObject({
  name: z.string(),
  /** Linked features may omit it (they show their source); it is read as an empty text then. */
  description: z.string().default(''),
  source: z.string().optional(),
  /** Set for features that are linked to a library feature or to a feature card of a card index. */
  link: featureLinkSchema.optional(),
});
export type Feature = z.infer<typeof featureSchema>;

export const abilityKeySchema = abilitiesSchema.keyof();
export type AbilityKey = z.infer<typeof abilityKeySchema>;

/**
 * Where a spell comes from, for spells that are not ad hoc: a spell of the campaign library (`library`, by name) or a
 * spell of a Spell List file (`file` and the spell's `spell` id). Library, spell list and character spell form a
 * hierarchy: a list spell may link to the library, a sheet spell to a list spell or to the library.
 * See docs/ui/Spell Links.md
 */
export const spellLinkSchema = z.object({
  /** Name of a spell in the campaign library. */
  library: z.string().optional(),
  /** Name of a spell in the global library, the top of the hierarchy (kept in this browser or app, shared by all campaigns). */
  global: z.string().optional(),
  /** Path (relative to the campaign root) of a Spell List file, with the id of the spell in it. */
  file: z.string().optional(),
  spell: z.string().optional(),
  /**
   * True: the spell shows the content of its source and follows changes of it (the fields of the spell itself are
   * ignored). Absent or false: the spell keeps its own copy and only remembers where it came from.
   */
  sync: z.boolean().optional(),
});
export type SpellLink = z.infer<typeof spellLinkSchema>;

export const spellSchema = z.looseObject({
  name: z.string(),
  /** 0 = cantrip, 1–9 = spell level. */
  level: z.number().int().min(0).max(9),
  description: z.string().optional(),
  /** Dice notation for damage or healing, e.g. "8d6". Clickable in the view. */
  damage: z.string().optional(),
  prepared: z.boolean().optional(),
  /** School of magic, e.g. "Evocation". */
  school: z.string().optional(),
  /** E.g. "1 action", "1 bonus action or Ritual". */
  castingTime: z.string().optional(),
  /** E.g. "150 feet", "Self (15-foot cone)". */
  range: z.string().optional(),
  /** E.g. "V, S, M (a pinch of sulfur)". */
  components: z.string().optional(),
  /** Without the concentration part, e.g. "Up to 1 minute". */
  duration: z.string().optional(),
  /** Needs concentration; the view can mark the sheet as concentrating on it. */
  concentration: z.boolean().optional(),
  /** Set for spells that are linked to a library spell or to a spell of a spell list. */
  link: spellLinkSchema.optional(),
});
export type Spell = z.infer<typeof spellSchema>;

export const spellSlotSchema = z.object({
  level: z.number().int().min(1).max(9),
  max: z.number().int().min(0),
  used: z.number().int().min(0),
  /** When the slots of this level come back. Absent: on a long rest (the default for spell slots). */
  recharge: z.enum(['short', 'long']).optional(),
});
export type SpellSlot = z.infer<typeof spellSlotSchema>;

export const spellcastingSchema = z.looseObject({
  /** Spellcasting ability; save DC and attack bonus are derived from it. */
  ability: abilityKeySchema,
  slots: z.array(spellSlotSchema),
  spells: z.array(spellSchema),
});
export type Spellcasting = z.infer<typeof spellcastingSchema>;

/** A limited resource such as ki points or rages, tracked with pips like spell slots. */
export const resourceSchema = z.looseObject({
  name: z.string(),
  max: z.number().int().min(0),
  used: z.number().int().min(0),
  /**
   * When it comes back: at the start of the creature's turn in an initiative, or after a short or a long rest.
   * Absent: no automatic recharge.
   */
  recharge: z.enum(['turn', 'short', 'long']).optional(),
});
export type Resource = z.infer<typeof resourceSchema>;

export const deathSavesSchema = z.object({
  successes: z.number().int().min(0).max(3),
  failures: z.number().int().min(0).max(3),
});
export type DeathSaves = z.infer<typeof deathSavesSchema>;

/** One item inside an equipment pack (see docs/ui/SRD Import.md#Equipment). */
export const packContentSchema = z.object({ name: z.string(), quantity: z.number().int().min(1) });
export type PackContent = z.infer<typeof packContentSchema>;

/**
 * Where an item comes from, like `spellLinkSchema`: an item of the global or campaign item library (by name) or an item
 * card of a Card Index file (`file` and the card's `item` id). The quantity is never linked: only stat sheets have it.
 * See docs/ui/Item Links.md
 */
export const itemLinkSchema = z.object({
  /** Name of an item in the campaign library. */
  library: z.string().optional(),
  /** Name of an item in the global library, the top of the hierarchy. */
  global: z.string().optional(),
  /** Path (relative to the campaign root) of a Card Index file, with the id of the item card in it. */
  file: z.string().optional(),
  item: z.string().optional(),
  /** True: the item shows the content of its source (name, notes, contents). Absent: it keeps its own copy. */
  sync: z.boolean().optional(),
});
export type ItemLink = z.infer<typeof itemLinkSchema>;

export const equipmentItemSchema = z.looseObject({
  name: z.string(),
  quantity: z.number().int().min(0).optional(),
  notes: z.string().optional(),
  /** What an equipment pack holds; such items can be unpacked into these items. */
  contents: z.array(packContentSchema).optional(),
  /** Optional stat fields, free text (e.g. `1d8 slashing`, `14 + Dex (max 2)`, `80/320`, `15 gp`, `3 lb.`). */
  damage: z.string().optional(),
  armorClass: z.string().optional(),
  range: z.string().optional(),
  cost: z.string().optional(),
  weight: z.string().optional(),
  /** One of `ITEM_RARITIES` (items/itemFields.ts); colours the picture frame of an item. */
  rarity: z.string().optional(),
  /** Short labels like a sheet's proficiencies: `martial weapon`, `heavy armor`, `thieves' tools`. */
  tags: z.array(z.string()).optional(),
  /** Set for items that are linked to a library item or to an item card of a card index. */
  link: itemLinkSchema.optional(),
});
export type EquipmentItem = z.infer<typeof equipmentItemSchema>;

export const COIN_KEYS = ['cp', 'sp', 'ep', 'gp', 'pp'] as const;
export const currencySchema = z.object({
  cp: z.number().int().min(0),
  sp: z.number().int().min(0),
  ep: z.number().int().min(0),
  gp: z.number().int().min(0),
  pp: z.number().int().min(0),
});
export type Currency = z.infer<typeof currencySchema>;

/**
 * Fields that only D&D 5e uses have defaults, so sheets of other game systems can leave them out (they are filled in
 * when read and left out again when saved, see `compactStatSheet`). See docs/data/Stat Sheet Format.md#Game systems
 */
export const statSheetSchema = z.looseObject({
  type: z.literal('statSheet'),
  version: z.literal(1),
  kind: z.enum(['character', 'creature']),
  name: z.string(),
  /**
   * Id of the game system the sheet was made for; absent: D&D 5e. The campaign's system decides how it is shown
   * today; the field is there for per-sheet systems later.
   */
  system: z.string().optional(),
  /** Attribute values of systems other than D&D 5e (e.g. Draw Steel's characteristics), by attribute id. */
  attributes: z.record(z.string(), z.number()).optional(),
  /** Data of extensions by extension id (e.g. `drawsteel`); kept as it is while the extension is off. */
  ext: z.record(z.string(), z.unknown()).optional(),
  /** Path to an image inside the campaign folder, relative to the campaign root. */
  portrait: z.string().optional(),
  race: z.string().optional(),
  classes: z.array(z.object({ name: z.string(), level: z.number().int().min(1) })).optional(),
  /** Challenge rating, creatures only. */
  challengeRating: z.string().optional(),
  xp: z.number().default(0),
  armorClass: z.number().default(10),
  speed: z.number().default(30),
  hitPoints: hitPointsSchema,
  hitDice: z.string().optional(),
  /** Hit dice spent since the last long rest, by die size (`"8"` for d8). Missing: none spent. */
  hitDiceUsed: z.record(z.string(), z.number().int().min(0)).optional(),
  /** Optional: without it the bonus is derived from character level or challenge rating. */
  proficiencyBonus: z.number().optional(),
  /** Extra initiative bonus on top of the Dexterity modifier (e.g. from Alert). */
  initiativeBonus: z.number().optional(),
  abilities: abilitiesSchema.default(() => ({ ...DEFAULT_ABILITIES })),
  savingThrowProficiencies: z.array(abilityKeySchema).default(() => []),
  /** Ability -> manual value a saving throw adds to the ability modifier instead of the proficiency bonus. */
  savingThrowOverrides: z.partialRecord(abilityKeySchema, z.number()).optional(),
  /** Skill name -> proficiency level (1 = proficient, 2 = expertise). */
  skills: z.record(z.string(), z.union([z.literal(1), z.literal(2)])).default(() => ({})),
  /** Skill name -> manual proficiency value, added to the ability modifier instead of the proficiency bonus. */
  skillOverrides: z.record(z.string(), z.number()).optional(),
  proficiencies: z.array(z.string()).default(() => []),
  features: z.array(featureSchema).default(() => []),
  attacks: z.array(attackSchema).default(() => []),
  spellcasting: spellcastingSchema.optional(),
  /** Custom resources (ki points, rages, channel divinity…). */
  resources: z.array(resourceSchema).optional(),
  statusEffects: z.array(z.string()).default(() => []),
  /** Status effects with a duration: rounds left by effect name (0 or less: expired). See docs/ui/Status Effect Durations.md */
  effectRounds: z.record(z.string(), z.number().int()).optional(),
  concentration: z.string().nullable().default(null),
  deathSaves: deathSavesSchema.optional(),
  inspiration: z.boolean().optional(),
  equipment: z.array(equipmentItemSchema).optional(),
  currency: currencySchema.optional(),
  /** Show saving throws and skills without proficiency in view mode. Absent: the default from Settings. */
  showUnsetProficiencies: z.boolean().optional(),
  notes: z.string().optional(),
});
export type StatSheet = z.infer<typeof statSheetSchema>;
export type StatSheetKind = StatSheet['kind'];

export function newStatSheet(name: string): StatSheet {
  return {
    type: 'statSheet',
    version: 1,
    kind: 'character',
    name,
    xp: 0,
    armorClass: 10,
    speed: 30,
    hitPoints: { current: 10, max: 10, temp: 0 },
    proficiencyBonus: 2,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    savingThrowProficiencies: [],
    skills: {},
    proficiencies: [],
    features: [],
    attacks: [],
    statusEffects: [],
    concentration: null,
  };
}

/** D&D fields a sheet of another system leaves out when they hold their default (see `compactStatSheet`). */
const DND_DEFAULTS: Partial<Record<keyof StatSheet, unknown>> = {
  abilities: DEFAULT_ABILITIES,
  savingThrowProficiencies: [],
  armorClass: 10,
  concentration: null,
  attacks: [],
  skills: {},
  proficiencies: [],
  features: [],
  statusEffects: [],
  xp: 0,
};

/**
 * The sheet as it is saved: a sheet of another system than D&D 5e (`system` set) leaves out the D&D fields that still
 * hold their defaults, so its file has no D&D values it never used. D&D sheets are saved as they are.
 */
export function compactStatSheet(sheet: StatSheet): StatSheet {
  if (!sheet.system || sheet.system === 'dnd5e') return sheet;
  const out: Record<string, unknown> = { ...sheet };
  for (const [key, value] of Object.entries(DND_DEFAULTS))
    if (JSON.stringify(out[key]) === JSON.stringify(value)) delete out[key];
  return out as StatSheet;
}
