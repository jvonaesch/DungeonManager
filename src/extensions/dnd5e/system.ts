import { d20 } from '../../features/dice/dice';
import { ABILITY_NAMES, ABILITY_ORDER, modifierOf } from '../../features/stat-sheet/abilities';
import { newStatSheet, type AbilityKey } from '../../types/statSheet';
import type { GameSystem } from '../../systems/types';

/**
 * D&D 5e: the system every campaign without a `campaign.json` uses. Its rules (ability modifiers, proficiency, saves,
 * skills) are in `features/stat-sheet/abilities.ts`; the sheet keeps its ability scores in `abilities`.
 * See docs/concepts/Game Systems.md#D&D 5e
 */
const isAbility = (id: string): id is AbilityKey => (ABILITY_ORDER as string[]).includes(id);

export const DND5E_CONDITIONS = [
  'Blinded',
  'Charmed',
  'Deafened',
  'Exhaustion',
  'Frightened',
  'Grappled',
  'Incapacitated',
  'Invisible',
  'Paralyzed',
  'Petrified',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned',
  'Unconscious',
];

export const dnd5eSystem: GameSystem = {
  id: 'dnd5e',
  name: 'D&D 5e',
  description: 'Ability scores, saving throws and skills, spell slots, concentration, death saves and the SRD search.',
  extension: 'dnd5e',
  terms: {
    attributes: 'Ability scores',
    hitPoints: 'Hit Points',
    hitPointsShort: 'HP',
    check: 'check',
    speedUnit: ' ft',
    features: 'Features & Traits',
    proficiencies: 'Proficiencies & Languages',
  },
  mechanics: {
    armorClass: true,
    initiativeRoll: true,
    concentration: true,
    deathSaves: true,
    hitDice: true,
    currency: true,
  },
  attributes: ABILITY_ORDER.map((id) => ({
    id,
    name: ABILITY_NAMES[id],
    abbr: id.toUpperCase(),
    min: 1,
    max: 30,
    initial: 10,
  })),
  attributeScores: true,
  attributeValue: (sheet, id) => (isAbility(id) ? sheet.abilities[id] : 10),
  withAttribute: (sheet, id, value) => (isAbility(id) ? { abilities: { ...sheet.abilities, [id]: value } } : {}),
  attributeBonus: (sheet, id) => (isAbility(id) ? modifierOf(sheet, id) : 0),
  checkDice: (bonus) => d20(bonus),
  defaultDice: d20(0),
  commonRolls: [
    { label: 'Advantage', notation: '2d20kh1 + x', keepName: true },
    { label: 'Disadvantage', notation: '2d20kl1 + x', keepName: true },
  ],
  rests: {
    kinds: ['short', 'long'],
    labels: { short: 'Short rest', long: 'Long rest' },
    hints: {
      short: 'Short rest: resources that recharge on a short rest come back',
      long: 'Long rest: spell slots, resources and hit points come back',
    },
  },
  conditions: DND5E_CONDITIONS,
  layout: {
    identity: ['dnd5e.identity'],
    header: ['attributes'],
    vitals: [
      'armorClass',
      'dnd5e.initiative',
      'speed',
      'dnd5e.proficiency',
      'hitPoints',
      'dnd5e.hitDice',
      'xp',
      'dnd5e.passivePerception',
    ],
    status: ['dnd5e.concentration', 'statusEffects', 'dnd5e.deathSaves', 'dnd5e.inspiration'],
    columns: [
      ['dnd5e.unsetProficiencies', 'dnd5e.savingThrows', 'dnd5e.skills'],
      ['attacks', 'dnd5e.spellcasting', 'resources'],
      ['proficiencies', 'equipment', 'features'],
    ],
  },
  newSheet: newStatSheet,
};
