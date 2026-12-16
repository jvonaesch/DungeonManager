import { create } from 'zustand';
import type { EquipmentItem } from '../../types/statSheet';
import type { SrdItem } from './srdApi';

/**
 * State of the SRD equipment dialog: open with the function that gets the chosen item. `file` is set when the
 * item becomes a new item file (instead of going onto a stat sheet).
 */
export const useEquipmentPicker = create<{ onPick: ((item: EquipmentItem) => void) | null; file: boolean }>(() => ({
  onPick: null,
  file: false,
}));

/** Opens the SRD equipment search; `onPick` gets the chosen item. See docs/ui/SRD Import.md#Equipment */
export function openSrdEquipment(onPick: (item: EquipmentItem) => void, { file = false } = {}): void {
  useEquipmentPicker.setState({ onPick, file });
}

export function closeSrdEquipment(): void {
  useEquipmentPicker.setState({ onPick: null, file: false });
}

/**
 * What goes onto the sheet or into the item file: the search text is only for reading, but the prose of the entry
 * (its normal description) is kept and goes after the notes.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function pickedItem({ description, text, ...entry }: SrdItem): EquipmentItem {
  const notes = [entry.notes, text].filter(Boolean).join('\n\n');
  return { ...entry, ...(notes ? { notes } : {}) };
}
