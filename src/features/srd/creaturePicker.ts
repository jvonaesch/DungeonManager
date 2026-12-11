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
      target: 'initiative' | 'party';
      /** False when the initiative or party cannot get a sheet file next to it (no path known). */
      canSaveSheet: boolean;
      onAdd: (sheet: StatSheet, count: number, withSheet: boolean) => void;
    };

/** The open request and, for initiatives and parties, how many copies to add (back to 1 on every open). */
export const useCreaturePicker = create<{ request: CreatureRequest | null; count: number }>(() => ({
  request: null,
  count: 1,
}));

export function openSrdCreatures(request: CreatureRequest): void {
  useCreaturePicker.setState({ request, count: 1 });
}

export function closeSrdCreatures(): void {
  useCreaturePicker.setState({ request: null });
}
