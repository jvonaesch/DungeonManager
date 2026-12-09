import { z } from 'zod';

/** A group of stat sheets, e.g. the player characters. See docs/data/Party Format.md */
export const partySchema = z.looseObject({
  type: z.literal('party'),
  version: z.literal(1),
  name: z.string(),
  /** Stat sheet files of the members, paths relative to the campaign root, in display order. */
  members: z.array(z.string()),
});
export type Party = z.infer<typeof partySchema>;

export function newParty(name: string): Party {
  return { type: 'party', version: 1, name, members: [] };
}

/** The party with the given stat sheets added at the end; paths it already has are skipped. */
export function withMembers(party: Party, paths: string[]): Party {
  const members = [...party.members];
  for (const path of paths) if (path && !members.includes(path)) members.push(path);
  return members.length === party.members.length ? party : { ...party, members };
}
