import { create } from 'zustand';
import type { EquipmentItem } from '../../types/statSheet';

/** State of the SRD equipment dialog: open with the function that adds the chosen item to a stat sheet. */
export const useEquipmentPicker = create<{ onPick: ((item: EquipmentItem) => void) | null }>(() => ({
  onPick: null,
}));

/** Opens the SRD equipment search; `onPick` gets the chosen item. See docs/ui/SRD Import.md#Equipment */
export function openSrdEquipment(onPick: (item: EquipmentItem) => void): void {
  useEquipmentPicker.setState({ onPick });
}

export function closeSrdEquipment(): void {
  useEquipmentPicker.setState({ onPick: null });
}
