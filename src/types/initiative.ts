import type { DataFileBase } from './dataFile';

/** See docs/data/Initiative Format.md */
export interface Participant {
  id: string;
  name: string;
  /** Optional link to a Stat Sheet, path relative to the campaign root. */
  statSheet?: string;
  initiative: number | null;
  dexModifier?: number;
  hp: { current: number; max: number; temp: number };
  statusEffects: string[];
  concentration: string | null;
}

export interface Initiative extends DataFileBase<'initiative'> {
  name: string;
  round: number;
  /** Index into `participants` of whose turn it is. */
  currentTurn: number;
  participants: Participant[];
}
