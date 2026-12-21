import { create } from 'zustand';
import type { Feature, StatSheet } from '../../types/statSheet';
import type { LibrarySpell } from './spellLibrary';
import type { LibraryScope } from './libraryStore';
import type { LibraryTable } from './tableLibrary';
import type { LibraryItem } from './itemLibrary';
import { useSettings } from '../settings/settingsStore';
import { useUi } from '../../app/uiStore';
import { useWorkspace } from '../workspace/workspaceStore';

/**
 * Where a picked stat sheet comes from: a saved library entry, public content (the SRD search or a creature source of
 * the game system), or a stat sheet file of the campaign (`path`, so it can be linked).
 */
export type SheetOrigin = { from: 'library' } | { from: 'srd' } | { from: 'file'; path: string };

/** The kinds of library entries. */
export type LibraryKind = 'features' | 'spells' | 'sheets' | 'tables' | 'items';

/**
 * State of the library dialog: `pick` adds a feature or spell to a stat sheet, or picks a stat sheet template
 * for a new file or initiative participants (`onPick` gets a copy); `manage` edits the libraries (opened from
 * the toolbar). Random tables are picked for a tables file.
 */
export type LibraryDialogState =
  | { mode: 'pick'; kind: 'features'; onPick: (feature: Feature, scope: LibraryScope) => void }
  | { mode: 'pick'; kind: 'spells'; onPick: (spell: LibrarySpell, scope: LibraryScope) => void }
  | {
      mode: 'pick';
      kind: 'sheets';
      onPick: (sheet: StatSheet, origin: SheetOrigin) => void;
      title: string;
      first?: LibraryScope;
    }
  | { mode: 'pick'; kind: 'tables'; onPick: (table: LibraryTable, scope?: LibraryScope) => void }
  | { mode: 'pick'; kind: 'items'; onPick: (item: LibraryItem, scope: LibraryScope) => void; first?: LibraryScope }
  | { mode: 'manage' }
  | { mode: null };

export const useLibraryPicker = create<LibraryDialogState>(() => ({ mode: null }));

/** Opens the library dialog to pick a feature; `onPick` gets a copy of the chosen feature and the library it is from. */
export function openFeatureLibrary(onPick: (feature: Feature, scope: LibraryScope) => void): void {
  useLibraryPicker.setState({ mode: 'pick', kind: 'features', onPick }, true);
}

/** Opens the library dialog to pick a spell; `onPick` gets a copy of the chosen spell and the library it is from. */
export function openSpellLibrary(onPick: (spell: LibrarySpell, scope: LibraryScope) => void): void {
  useLibraryPicker.setState({ mode: 'pick', kind: 'spells', onPick }, true);
}

/** Opens the library dialog to pick a stat sheet template; `title` names what it is for, `first` the library listed first. */
export function openSheetLibrary(
  onPick: (sheet: StatSheet, origin: SheetOrigin) => void,
  title = 'Stat sheet from library',
  first?: LibraryScope,
): void {
  useLibraryPicker.setState({ mode: 'pick', kind: 'sheets', onPick, title, first }, true);
}

/** Opens the library dialog to pick a random table for a tables file; `onPick` gets a copy. */
export function openTableLibrary(onPick: (table: LibraryTable, scope?: LibraryScope) => void): void {
  useLibraryPicker.setState({ mode: 'pick', kind: 'tables', onPick }, true);
}

/** Opens the library dialog to pick an item for an item card or file; `onPick` gets a copy and the library it is from; `first` is the library listed first. */
export function openItemLibrary(onPick: (item: LibraryItem, scope: LibraryScope) => void, first?: LibraryScope): void {
  useLibraryPicker.setState({ mode: 'pick', kind: 'items', onPick, first }, true);
}

export const LIBRARY_COMPONENT = 'library';

/** Opens the library to edit the campaign and global libraries: as a tab with the setting `libraryAsTab` (not on the phone), else as the dialog. */
export function manageLibrary(): void {
  const { api } = useWorkspace.getState();
  if (useSettings.getState().libraryAsTab && api && !useUi.getState().phone) {
    const open = api.panels.find((p) => p.view.contentComponent === LIBRARY_COMPONENT);
    if (open) open.api.setActive();
    else {
      const group = api.activeGroup;
      api.addPanel({
        id: 'library',
        component: LIBRARY_COMPONENT,
        title: 'Library',
        ...(group ? { position: { referenceGroup: group.id, direction: 'within' as const } } : {}),
      });
    }
    return;
  }
  useLibraryPicker.setState({ mode: 'manage' }, true);
}

export function closeLibrary(): void {
  useLibraryPicker.setState({ mode: null }, true);
}
