import type { Initiative } from '../../types/initiative';
import type { DroppedEntry } from '../party/partyFiles';
import { participantFromMember } from '../party/partyMembers';
import { addParticipants, participantsFromSheet } from './turnOrder';

/**
 * Adds dropped stat sheets and party members (a whole party chosen or dropped) to the initiative, in order.
 * See docs/ui/Initiative View.md#Adding participants
 */
export function addDroppedEntries(init: Initiative, entries: DroppedEntry[]): Initiative {
  let next = init;
  for (const entry of entries)
    next = addParticipants(
      next,
      entry.kind === 'sheet'
        ? participantsFromSheet(next, entry.path, entry.sheet, 1)
        : // A creature synced with its sheet in a party joins as a numbered copy, like the sheet itself.
          entry.member.sync && entry.member.statSheet && entry.sheet?.kind === 'creature'
          ? participantsFromSheet(next, entry.member.statSheet, entry.sheet, 1)
          : [participantFromMember(next, entry.member, entry.sheet)],
    );
  return next;
}
