import { z } from 'zod';
import { deathSavesSchema } from './statSheet';

/** Per-turn resources used this turn; movement is in feet. See docs/ui/Initiative View.md#Resource panel */
export const turnUsedSchema = z.object({
  action: z.boolean().optional(),
  bonusAction: z.boolean().optional(),
  reaction: z.boolean().optional(),
  interaction: z.boolean().optional(),
  movement: z.number().int().min(0).optional(),
});
export type TurnUsed = z.infer<typeof turnUsedSchema>;

/** See docs/data/Initiative Format.md */
export const participantSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  /** Optional link to a Stat Sheet, path relative to the campaign root. */
  statSheet: z.string().optional(),
  /**
   * When true (and `statSheet` is set), HP, status effects and concentration are read from and written to
   * the linked stat sheet; the values below are a copy kept as a fallback. Default false.
   */
  sync: z.boolean().optional(),
  initiative: z.number().nullable(),
  /** Tie-breaker, and the roll bonus of participants without a linked stat sheet. */
  dexModifier: z.number().optional(),
  /** Armor class of participants without a linked stat sheet (linked ones show the sheet's AC). */
  armorClass: z.number().optional(),
  hp: z.object({ current: z.number(), max: z.number(), temp: z.number() }),
  statusEffects: z.array(z.string()),
  concentration: z.string().nullable(),
  /** Death saves of a downed character without a synced sheet (synced ones use the sheet's). */
  deathSaves: deathSavesSchema.optional(),
  /**
   * Status effects with a duration: the round in which each one ends, by effect name.
   * Rounds left = that round minus the current round; at 0 or below the effect is expired.
   */
  effectEnds: z.record(z.string(), z.number().int()).optional(),
  /** Walking speed in feet of participants without a linked sheet (linked ones use the sheet's). Default 30. */
  speed: z.number().int().min(0).optional(),
  /** What the participant used this turn; cleared when their turn starts. Absent: everything available. */
  turnUsed: turnUsedSchema.optional(),
  /**
   * Template copies (unsynced): used spell slots and custom resources by key (`slot:3`, `resource:Ki points`).
   * Synced participants use the amounts on the sheet instead.
   */
  resourcesUsed: z.record(z.string(), z.number().int().min(0)).optional(),
});
export type Participant = z.infer<typeof participantSchema>;

export const initiativeSchema = z.looseObject({
  type: z.literal('initiative'),
  version: z.literal(1),
  name: z.string(),
  round: z.number().int().min(1),
  /** Index into `participants` of whose turn it is. Participants are stored in turn order. */
  currentTurn: z.number().int().min(0),
  participants: z.array(participantSchema),
});
export type Initiative = z.infer<typeof initiativeSchema>;

export function newInitiative(name: string): Initiative {
  return { type: 'initiative', version: 1, name, round: 1, currentTurn: 0, participants: [] };
}
