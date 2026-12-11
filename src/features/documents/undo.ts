import { useEffect } from 'react';
import type { IDockviewPanel } from 'dockview-react';
import { useCampaign } from '../campaign/campaignStore';
import { useSettings } from '../settings/settingsStore';
import { useSheetUi } from '../stat-sheet/sheetUi';
import { useWorkspace, type DocumentParams } from '../workspace/workspaceStore';
import type { Initiative } from '../../types/initiative';
import { memberSheets, type Party } from '../../types/party';
import { documentHistory, useDocuments } from './documentStore';
import { needsEditMode } from './editModeChanges';
import { redoDelete, undoDelete } from '../campaign/deleteHistory';
import { isMarkdownPath } from '../campaign/fs/paths';

/**
 * Undo and redo for the focused tab: Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z (Cmd on macOS). With the focus in the
 * sidebar they undo and redo deletions of files and folders instead (deleteHistory.ts).
 * Steps are applied with `setText()`, so they are saved like any other edit.
 * See docs/concepts/Documents.md#Undo and redo
 */
type Key = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;

export function undoShortcut(e: Key): 'undo' | 'redo' | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo';
  if (key === 'y' && !e.shiftKey) return 'redo';
  return null;
}

const TEXT_INPUTS = new Set(['text', 'search', 'email', 'number', 'password', 'tel', 'url', '']);

/**
 * Text fields keep the browser's own undo for what is typed in them. Number fields (`data-app-undo`, e.g. the
 * round or hit points) don't: every change there is saved at once, so Ctrl+Z undoes it like a button click.
 */
export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.hasAttribute('data-app-undo')) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && TEXT_INPUTS.has(target.getAttribute('type') ?? '');
}

/**
 * Files an undo in this tab reaches: its own file, for a party its members, and for an initiative file also the linked stat sheets
 * (damage, conditions and death saves of synced participants are written to the sheets).
 */
export function undoScope(path: string): string[] {
  const parsed = useDocuments.getState().docs[path]?.parsed;
  if (parsed?.status === 'valid' && parsed.type === 'party') return [path, ...memberSheets(parsed.data as Party)];
  if (parsed?.status !== 'valid' || parsed.type !== 'initiative') return [path];
  const linked = (parsed.data as Initiative).participants.flatMap((p) => (p.statSheet ? [p.statSheet] : []));
  return [path, ...linked];
}

function panelPath(panel: IDockviewPanel | undefined): string | undefined {
  return (panel?.params as Partial<DocumentParams> | undefined)?.path;
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function canUndo(panel: IDockviewPanel | undefined, kind: 'undo' | 'redo'): boolean {
  const path = panelPath(panel);
  if (!path || !useCampaign.getState().fs?.writable) return false;
  const scope = undoScope(path);
  return kind === 'undo' ? documentHistory.canUndo(scope) : documentHistory.canRedo(scope);
}

/**
 * Undoes or redoes the last step of the tab's file. If the step changes something only edit mode can change
 * (e.g. max HP), the tab switches to edit mode; live values (HP, conditions) leave the mode as it is.
 * Returns whether anything changed.
 */
export function undoInPanel(panel: IDockviewPanel | undefined, kind: 'undo' | 'redo'): boolean {
  const path = panelPath(panel);
  if (!panel || !path || !useCampaign.getState().fs?.writable) return false;
  documentHistory.maxFiles = useSettings.getState().undoFiles;
  documentHistory.trim();
  const { docs, setText } = useDocuments.getState();
  const textOf = (p: string) => docs[p]?.text;
  const steps = (kind === 'undo' ? documentHistory.undo : documentHistory.redo).call(
    documentHistory,
    undoScope(path),
    textOf,
  );
  for (const step of steps) {
    const doc = docs[step.path];
    const type = doc.parsed.status === 'unknown' ? null : doc.parsed.type;
    // Texts can only be changed in edit mode (the editor), so undoing one shows the editor.
    if (step.path === path && (isMarkdownPath(path) || needsEditMode(type, parse(doc.text), parse(step.text)))) {
      const ui = useSheetUi.getState();
      if (!ui.source[panel.id] && (ui.modes[panel.id] ?? useSettings.getState().defaultSheetMode) !== 'edit')
        ui.setMode(panel.id, 'edit');
    }
    setText(step.path, step.text, { history: false });
  }
  return steps.length > 0;
}

/** The focus is in the sidebar (file tree), where Ctrl+Z undoes deletions instead of the tab's edits. */
export function inSidebar(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest('#sidebar');
}

/** Listens for the undo and redo shortcuts. Mounted once in App.tsx. */
export function useUndoShortcut(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const kind = undoShortcut(e);
      if (!kind || e.defaultPrevented || isTextEntry(e.target)) return;
      // Modal dialogs (settings, library, confirmations) are not about the focused tab.
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      // In the sidebar, undo is about deleted files and folders (docs/ui/Window Layout.md#Sidebar).
      if (inSidebar(e.target)) void (kind === 'undo' ? undoDelete() : redoDelete());
      else undoInPanel(useWorkspace.getState().api?.activePanel, kind);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
