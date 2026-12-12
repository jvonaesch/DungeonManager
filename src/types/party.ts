import { z } from 'zod';
import { hitPointsSchema } from './statSheet';

/**
 * A party member: linked to a stat sheet (`sync`: HP, status effects and concentration live on the sheet), a copy
 * from a sheet (own HP, the sheet for portrait, AC and resources) or ad hoc (no sheet). The same fields as an
 * initiative participant, without the turn order. See docs/data/Party Format.md
 */
export const partyMemberSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  /** Stat sheet file, path relative to the campaign root. */
  statSheet: z.string().optional(),
  /** Live values are read from and written to the linked sheet. */
  sync: z.boolean().optional(),
  /** Armor class of members without a linked sheet. */
  armorClass: z.number().optional(),
  hp: hitPointsSchema,
  statusEffects: z.array(z.string()),
  /** Status effects with a duration: rounds left by effect name (0 or less: expired). See docs/ui/Status Effect Durations.md */
  effectRounds: z.record(z.string(), z.number().int()).optional(),
  concentration: z.string().nullable(),
  /** Copies from a sheet: used spell slots and resources by key (`slot:3`, `resource:Ki points`). */
  resourcesUsed: z.record(z.string(), z.number().int().min(0)).optional(),
});
export type PartyMember = z.infer<typeof partyMemberSchema>;

/** The first party files listed members as stat sheet paths: such an entry is a member synced with that sheet. */
function memberFromPath(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const name = value.replace(/^.*\//, '').replace(/\.json$/i, '');
  return {
    id: value,
    name,
    statSheet: value,
    sync: true,
    hp: { current: 0, max: 0, temp: 0 },
    statusEffects: [],
    concentration: null,
  };
}

/** A group of characters, e.g. the player characters. See docs/data/Party Format.md */
export const partySchema = z.looseObject({
  type: z.literal('party'),
  version: z.literal(1),
  name: z.string(),
  /** In display order. */
  members: z.array(z.preprocess(memberFromPath, partyMemberSchema)),
  /** Markdown notes of the party, optional (files from before have none). */
  notes: z.string().optional(),
});
export type Party = z.infer<typeof partySchema>;

export function newParty(name: string): Party {
  return { type: 'party', version: 1, name, members: [] };
}

/** Stat sheet files the party's members are linked to. */
export const memberSheets = (party: Party): string[] =>
  party.members.flatMap((m) => (m.statSheet ? [m.statSheet] : []));
