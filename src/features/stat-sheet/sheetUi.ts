import { create } from 'zustand';
import { useSettings, type SheetMode } from '../settings/settingsStore';

/**
 * Per-tab view state of stat sheets: Edit/View mode and whether the JSON source is shown.
 * Keyed by the dockview panel id, so two tabs of one file can be in different modes.
 * Not saved: a reopened tab starts in the default mode from Settings. See docs/ui/Stat Sheet View.md#Modes
 */
interface SheetUiState {
  modes: Record<string, SheetMode>;
  source: Record<string, boolean>;
  setMode: (panelId: string, mode: SheetMode) => void;
  toggleSource: (panelId: string) => void;
}

export const useSheetUi = create<SheetUiState>()((set) => ({
  modes: {},
  source: {},
  setMode: (panelId, mode) => set((s) => ({ modes: { ...s.modes, [panelId]: mode } })),
  toggleSource: (panelId) => set((s) => ({ source: { ...s.source, [panelId]: !s.source[panelId] } })),
}));

/** Mode of a tab, falling back to the default from Settings. */
export function useSheetMode(panelId: string | undefined): SheetMode {
  const mode = useSheetUi((s) => (panelId ? s.modes[panelId] : undefined));
  const fallback = useSettings((s) => s.defaultSheetMode);
  return mode ?? fallback;
}

export function useShowSource(panelId: string | undefined): boolean {
  return useSheetUi((s) => (panelId ? !!s.source[panelId] : false));
}
