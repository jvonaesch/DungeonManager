import type { DataFileBase } from './dataFile';

/** See docs/data/Stat Sheet Format.md */
export interface AbilityScores {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export type StatSheetKind = 'character' | 'creature';

export interface HitPoints {
  current: number;
  max: number;
  temp: number;
}

export interface Attack {
  name: string;
  /** Attack roll bonus, e.g. 5 for "+5 to hit". */
  toHit: number;
  /** Dice notation, e.g. "1d8+3". */
  damage: string;
  damageType?: string;
  notes?: string;
}

export interface Feature {
  name: string;
  description: string;
  source?: string;
}

export interface StatSheet extends DataFileBase<'statSheet'> {
  kind: StatSheetKind;
  name: string;
  /** Path to an image inside the campaign folder, relative to the campaign root. */
  portrait?: string;
  race?: string;
  classes?: { name: string; level: number }[];
  /** Challenge rating, creatures only. */
  challengeRating?: string;
  xp: number;
  armorClass: number;
  speed: number;
  hitPoints: HitPoints;
  hitDice?: string;
  proficiencyBonus: number;
  abilities: AbilityScores;
  savingThrowProficiencies: (keyof AbilityScores)[];
  /** Skill name -> proficiency level (1 = proficient, 2 = expertise). */
  skills: Record<string, 1 | 2>;
  proficiencies: string[];
  features: Feature[];
  attacks: Attack[];
  statusEffects: string[];
  concentration: string | null;
  notes?: string;
}
