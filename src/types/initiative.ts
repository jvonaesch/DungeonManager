import { z } from 'zod';

/** See docs/data/Initiative Format.md */
export const participantSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  /** Optional link to a Stat Sheet, path relative to the campaign root. */
  statSheet: z.string().optional(),
  initiative: z.number().nullable(),
  dexModifier: z.number().optional(),
  hp: z.object({ current: z.number(), max: z.number(), temp: z.number() }),
  statusEffects: z.array(z.string()),
  concentration: z.string().nullable(),
});
export type Participant = z.infer<typeof participantSchema>;

export const initiativeSchema = z.looseObject({
  type: z.literal('initiative'),
  version: z.literal(1),
  name: z.string(),
  round: z.number().int().min(1),
  /** Index into `participants` of whose turn it is. */
  currentTurn: z.number().int().min(0),
  participants: z.array(participantSchema),
});
export type Initiative = z.infer<typeof initiativeSchema>;

export function newInitiative(name: string): Initiative {
  return { type: 'initiative', version: 1, name, round: 1, currentTurn: 0, participants: [] };
}
