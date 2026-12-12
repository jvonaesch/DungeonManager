import { create } from 'zustand';
import { useSettings, type SheetMode } from '../settings/settingsStore';

/**
 * Per-tab view state of stat sheets: Edit/View mode and whether the JSON source is shown.
 * The JSON source is only reachable while Settings → *Show JSON data options* is on.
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

// Turning *Show JSON data options* off switches every tab back from the JSON source to its view.
useSettings.subscribe((s, prev) => {
  if (prev.showJsonOptions && !s.showJsonOptions) useSheetUi.setState({ source: {} });
});

/** Mode of a tab, falling back to the default from Settings (texts always open in edit mode: `textFile`). */
export function useSheetMode(panelId: string | undefined, textFile = false): SheetMode {
  const mode = useSheetUi((s) => (panelId ? s.modes[panelId] : undefined));
  const fallback = useSettings((s) => s.defaultSheetMode);
  return mode ?? (textFile ? 'edit' : fallback);
}

export function useShowSource(panelId: string | undefined): boolean {
  const shown = useSheetUi((s) => (panelId ? !!s.source[panelId] : false));
  const allowed = useSettings((s) => s.showJsonOptions);
  return shown && allowed;
}
