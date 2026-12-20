import { create } from 'zustand';
import type { StatSheet } from '../../types/statSheet';

/**
 * What the SRD creature dialog was opened for: a new stat sheet file in a folder, or participants for an
 * initiative / members for a party (without a sheet, or with a new sheet next to that file).
 * See docs/ui/SRD Import.md#Creatures
 */
export type CreatureRequest =
  | {
      target: 'file';
      parent: string;
      /** Called with the new file's path before it opens (e.g. to link a table entry to it). */
      onCreated?: (path: string) => void;
    }
  | {
      /** The library picks a stat sheet (e.g. for a table entry or a card): the creature is used as it is. */
      target: 'pick';
      onPick: (sheet: StatSheet) => void;
    }
  | {
      target: 'initiative' | 'party';
      /** False when the initiative or party cannot get a sheet file next to it (no path known). */
      canSaveSheet: boolean;
      onAdd: (sheet: StatSheet, count: number, withSheet: boolean) => void;
    };

/** The open request and, for initiatives and parties, how many copies to add (back to 1 on every open). */
export const useCreaturePicker = create<{ request: CreatureRequest | null; dialog: CreatureDialog; count: number }>(
  () => ({ request: null, dialog: 'srd', count: 1 }),
);

/** Which dialog a request is shown in: the SRD search (D&D 5e) or the creature sources of an extension. */
export type CreatureDialog = 'srd' | 'sources';

/** The request and the dialog it is for; the SRD dialog and the creature source dialog each show their own. */
export function openCreatures(request: CreatureRequest, dialog: CreatureDialog): void {
  useCreaturePicker.setState({ request, dialog, count: 1 });
}

export function closeCreatures(): void {
  useCreaturePicker.setState({ request: null });
}

/** Kept for the callers of the SRD search. */
export const openSrdCreatures = (request: CreatureRequest): void => openCreatures(request, 'srd');
export const closeSrdCreatures = closeCreatures;
