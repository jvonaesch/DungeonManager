import { d20 } from '../features/dice/dice';
import type { StatSheet } from '../types/statSheet';
import type { GameSystem } from './types';

/**
 * Generic: a system without any game's rules. Sheets have hit points, speed, attacks, resources, equipment, features
 * and notes, but no attributes, skills or D&D mechanics. Used for campaigns whose system is not installed.
 * See docs/concepts/Game Systems.md#Generic
 */
export const genericSystem: GameSystem = {
  id: 'generic',
  name: 'Generic',
  description: 'No rules of any game: hit points, attacks, resources, equipment and features only.',
  extension: 'core',
  terms: {
    attributes: 'Attributes',
    hitPoints: 'Hit Points',
    hitPointsShort: 'HP',
    check: 'check',
    speedUnit: '',
    features: 'Features & Traits',
    proficiencies: 'Proficiencies & Languages',
  },
  mechanics: {
    armorClass: false,
    initiativeRoll: true,
    concentration: false,
    deathSaves: false,
    hitDice: false,
    currency: false,
  },
  attributes: [],
  attributeScores: false,
  attributeValue: (sheet, id) => sheet.attributes?.[id] ?? 0,
  withAttribute: (sheet, id, value) => ({ attributes: { ...sheet.attributes, [id]: value } }),
  attributeBonus: (sheet, id) => sheet.attributes?.[id] ?? 0,
  checkDice: (bonus) => d20(bonus),
  defaultDice: d20(0),
  commonRolls: [],
  rests: {
    kinds: ['short', 'long'],
    labels: { short: 'Short rest', long: 'Long rest' },
    hints: {
      short: 'Short rest: resources that recharge on a short rest come back',
      long: 'Long rest: resources and hit points come back',
    },
  },
  conditions: [],
  layout: {
    identity: ['identity'],
    header: [],
    vitals: ['hitPoints', 'speed', 'xp'],
    status: ['statusEffects'],
    columns: [['attacks', 'resources'], ['proficiencies', 'equipment'], ['features']],
  },
  newSheet: (name): StatSheet => ({
    type: 'statSheet',
    version: 1,
    kind: 'character',
    name,
    system: 'generic',
    xp: 0,
    armorClass: 10,
    speed: 30,
    hitPoints: { current: 10, max: 10, temp: 0 },
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    savingThrowProficiencies: [],
    skills: {},
    proficiencies: [],
    features: [],
    attacks: [],
    statusEffects: [],
    concentration: null,
  }),
};
