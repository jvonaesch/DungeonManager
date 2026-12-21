import type { PaletteItem } from './modes';
import { registerCommand } from './registry';
import { hasViewCommand, runViewCommand } from './viewCommands';
import { activeDocumentPath } from '../backlinks/backlinksStore';
import { useUi } from '../../app/uiStore';
import { useCampaign } from '../campaign/campaignStore';
import { copyInto } from '../campaign/copyPaste';
import { basename, dirname } from '../campaign/fs/paths';
import { createNamed, type QuickKind } from '../documents/namedFiles';
import { flushAll, useDocuments } from '../documents/documentStore';
import { startCreate, startCreateFromLibrary, startCreateItemFromLibrary } from '../campaign/actions';
import { creatureSearchNow, openCreatureSearch } from '../sources/openCreatureSearch';
import { manageLibrary } from '../library/libraryPicker';
import { useRoller } from '../dice/rollerStore';
import { documentPanels, useWorkspace } from '../workspace/workspaceStore';
import { forgetClosed, lastClosed } from './recents';

/**
 * The commands of the palette beyond printing and settings: creating files, the workspace, the initiative and
 * party views, exporting and duplicating files, dice and the library. Registered by `registerAppCommands()` from
 * `builtin.ts`. See docs/ui/Command Palette.md#Commands
 */
const writable = () => !!useCampaign.getState().fs?.writable;
const hasCampaign = () => !!useCampaign.getState().fs;

function openPaths(): string[] {
  return documentPanels(useWorkspace.getState().api).map((p) => (p.params as unknown as { path: string }).path);
}

/** The path of the file that would be reopened, or null. */
export const closedPath = () => lastClosed((p) => openPaths().includes(p));

/** Reopens the tab closed last (a new tab next to the active one). */
export function reopenClosed(): boolean {
  const path = closedPath();
  if (!path) return false;
  forgetClosed(path);
  useWorkspace.getState().openFile(path, { newTab: true });
  return true;
}

/** The palette row for the last closed tab, shown first while the search is empty. */
export function reopenItem(): PaletteItem | null {
  const path = closedPath();
  if (!path) return null;
  return {
    id: 'reopen-closed',
    title: `Reopen closed tab: ${basename(path).replace(/\.[^.]+$/, '')}`,
    shortcut: 'Reopen',
    icon: 'undo',
    run: () => void reopenClosed(),
  };
}

/** Downloads a campaign file as it is on disk. */
export async function downloadFile(path: string): Promise<void> {
  const fs = useCampaign.getState().fs;
  if (!fs) return;
  await flushAll();
  const blob = await fs.readBlob(path);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = basename(path);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copies a file next to itself under a free name and opens the copy. */
export async function duplicateFile(path: string): Promise<string | null> {
  await flushAll();
  const [copy] = await copyInto([path], dirname(path));
  if (copy) useWorkspace.getState().openFile(copy, { newTab: true });
  return copy ?? null;
}

const hasDocument = () => {
  const path = activeDocumentPath();
  return path !== null && !!useDocuments.getState().docs[path];
};

const NEW_FILES: { id: string; kind: QuickKind; title: string }[] = [
  { id: 'statSheet', kind: 'statSheet', title: 'New stat sheet' },
  { id: 'initiative', kind: 'initiative', title: 'New initiative (encounter)' },
  { id: 'party', kind: 'party', title: 'New party' },
  { id: 'cardIndex', kind: 'cardIndex', title: 'New card index' },
  { id: 'item', kind: 'item', title: 'New item' },
  { id: 'text', kind: 'text', title: 'New text' },
];

/** Makes the sidebar visible, where the name of a new file is typed. */
function showSidebar(): void {
  const ui = useUi.getState();
  if (ui.phone) ui.setFilesOpen(true);
  else if (!ui.sidebarOpen) ui.toggleSidebar();
}

const activePanel = () => useWorkspace.getState().api?.activePanel;

function split(direction: 'right' | 'bottom'): void {
  const api = useWorkspace.getState().api;
  const panel = api?.activePanel;
  if (!api || !panel) return;
  // A tile with one tab splits nothing; the tab is moved into a new tile next to its own.
  panel.api.moveTo({ group: panel.group, position: direction });
}

/** *Switch campaign* rows: the recent folders, this browser's copies and the example campaign. */
export function campaignItems(): PaletteItem[] {
  const { recent, nativeRecent, browserCopies, openRecent, openNativeRecent, openBrowserCopy, openExample, fs } =
    useCampaign.getState();
  const item = (id: string, name: string, run: () => void | Promise<void>): PaletteItem => ({
    id: `campaign:${id}`,
    title: `Switch campaign: ${name}`,
    icon: 'book',
    run,
  });
  return [
    ...recent.map((r) => item(`recent:${r.id}`, r.name, () => openRecent(r))),
    ...nativeRecent.map((r) => item(`native:${r.id}`, r.name, () => openNativeRecent(r))),
    ...browserCopies.filter((n) => n !== fs?.name).map((n) => item(`copy:${n}`, n, () => openBrowserCopy(n))),
    item('example', 'Example campaign', () => openExample()),
  ];
}

export function registerAppCommands(): void {
  // ---- Create ----
  for (const f of NEW_FILES)
    registerCommand({ id: `create.${f.id}`, title: f.title, when: writable, run: () => void createNamed(f.kind) });
  registerCommand({
    id: 'create.folder',
    title: 'New folder',
    when: writable,
    run: () => (showSidebar(), startCreate('folder')),
  });
  registerCommand({
    id: 'create.sheetFromLibrary',
    title: 'New stat sheet from library…',
    when: writable,
    run: () => (showSidebar(), startCreateFromLibrary()),
  });
  registerCommand({
    id: 'create.itemFromLibrary',
    title: 'New item from library…',
    when: writable,
    run: () => (showSidebar(), startCreateItemFromLibrary()),
  });
  registerCommand({
    id: 'create.creature',
    title: 'New stat sheet from a creature source…',
    when: () => writable() && creatureSearchNow().available,
    run: () => openCreatureSearch({ target: 'file', parent: useCampaign.getState().currentFolder() }),
  });

  // ---- Workspace ----
  registerCommand({
    id: 'workspace.reopenClosed',
    title: 'Reopen closed tab',
    when: () => closedPath() !== null,
    run: () => void reopenClosed(),
  });
  registerCommand({
    id: 'workspace.newTab',
    title: 'New empty tab',
    when: () => !useUi.getState().phone && hasCampaign(),
    run: () => useWorkspace.getState().addBlankTab(),
  });
  registerCommand({
    id: 'workspace.closeTab',
    title: 'Close tab',
    when: () => !!activePanel(),
    run: () => activePanel()?.api.close(),
  });
  registerCommand({
    id: 'workspace.closeOthers',
    title: 'Close other tabs in this tile',
    when: () => (activePanel()?.group.panels.length ?? 0) > 1,
    run: () => {
      const keep = activePanel();
      for (const p of [...(keep?.group.panels ?? [])]) if (p !== keep) p.api.close();
    },
  });
  registerCommand({
    id: 'workspace.closeAll',
    title: 'Close all tabs',
    when: () => (useWorkspace.getState().api?.panels.length ?? 0) > 0,
    run: () => {
      for (const p of [...(useWorkspace.getState().api?.panels ?? [])]) p.api.close();
    },
  });
  registerCommand({
    id: 'workspace.splitRight',
    title: 'Move tab to a new tile on the right',
    when: () => !useUi.getState().phone && !!activePanel(),
    run: () => split('right'),
  });
  registerCommand({
    id: 'workspace.splitBelow',
    title: 'Move tab to a new tile below',
    when: () => !useUi.getState().phone && !!activePanel(),
    run: () => split('bottom'),
  });
  registerCommand({
    id: 'workspace.toggleSidebar',
    title: 'Toggle sidebar',
    when: () => !useUi.getState().phone,
    run: () => useUi.getState().toggleSidebar(),
  });
  registerCommand({
    id: 'workspace.closeCampaign',
    title: 'Close campaign',
    when: hasCampaign,
    run: () => useCampaign.getState().close(),
  });
  registerCommand({ id: 'library.open', title: 'Open library', when: hasCampaign, run: manageLibrary });
  registerCommand({ id: 'dice.roll', title: 'Open dice roller', run: () => useRoller.getState().openRoller() });

  // ---- Initiative and party (buttons of the focused tab) ----
  const view = (id: string, title: string, command: string) =>
    registerCommand({ id, title, when: () => hasViewCommand(command), run: () => void runViewCommand(command) });
  view('initiative.next', 'Next turn', 'next-turn');
  view('initiative.previous', 'Previous turn', 'previous-turn');
  view('initiative.rollAll', 'Roll initiative for everyone', 'roll-initiative');
  view('initiative.sort', 'Sort initiative order', 'sort-initiative');
  view('initiative.reset', 'End encounter: reset rounds and initiative', 'reset-encounter');
  view('initiative.add', 'Add participants or members', 'add-participants');

  // ---- Export and duplicate ----
  registerCommand({
    id: 'file.export',
    title: 'Export file (download)',
    when: () => hasDocument(),
    run: () => {
      const path = activeDocumentPath();
      if (path) return downloadFile(path);
    },
  });
  registerCommand({
    id: 'file.duplicate',
    title: 'Duplicate file',
    when: () => hasDocument() && writable(),
    run: () => {
      const path = activeDocumentPath();
      if (path) return void duplicateFile(path);
    },
  });
  registerCommand({
    id: 'campaign.exportZip',
    title: 'Export campaign as .zip',
    when: hasCampaign,
    run: () => useCampaign.getState().exportZip(),
  });
}
