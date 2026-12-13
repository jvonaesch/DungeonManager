import { useCallback } from 'react';
import { useCampaign } from '../campaign/campaignStore';
import { basename, dirname, displayName, isInside, isMarkdownPath, joinPath } from '../campaign/fs/paths';
import type { TreeNode } from '../campaign/fs/types';
import { useSettings } from '../settings/settingsStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { flushAll } from './documentStore';

/**
 * The toolbar's New initiative / stat sheet / party / tables buttons create the file right away under a default name and
 * open it in edit mode with the name field focused and selected. When the name field is left (or Enter), the file
 * is renamed after the typed name. The sidebar's *New file* still asks for the name first.
 * See docs/ui/Window Layout.md#Toolbar
 *
 * With the setting *Rename files with their documents* (on by default), changing the name at the top of any of these
 * documents renames its file the same way; links to the file follow (see references.ts).
 * See docs/concepts/Documents.md#Document titles
 */
export type QuickKind = 'initiative' | 'statSheet' | 'party' | 'tables' | 'spellList' | 'cardIndex' | 'item' | 'text';

export const DEFAULT_NAMES: Record<QuickKind, string> = {
  initiative: 'New initiative',
  statSheet: 'New stat sheet',
  party: 'New party',
  tables: 'New random tables',
  spellList: 'New spell list',
  cardIndex: 'New card index',
  item: 'New item',
  text: 'New text',
};

/** Files whose name field still waits for its name: focused when it appears, renamed after when left. */
const naming = new Set<string>();
const focusing = new Set<string>();

/** Names in `folder` (lower case), from the campaign tree: catches clashes that differ only by letter case. */
function namesIn(folder: string): Set<string> {
  let nodes: TreeNode[] = useCampaign.getState().tree;
  if (folder) {
    const find = (list: TreeNode[]): TreeNode | undefined => {
      for (const n of list) {
        if (n.path === folder) return n;
        if (n.kind === 'directory' && isInside(folder, n.path)) return find(n.children);
      }
    };
    const dir = find(nodes);
    nodes = dir?.kind === 'directory' ? dir.children : [];
  }
  return new Set(nodes.map((n) => n.name.toLowerCase()));
}

/**
 * `base`, or `base 2`, `base 3`, … whichever `<name><ext>` does not exist in `folder` yet (in any letter case, as
 * Windows and macOS folders don't tell names apart by case). `ext` is `.json` for data files, `.md` for texts.
 */
async function freeName(folder: string, base: string, except?: string, ext = '.json'): Promise<string> {
  const fs = useCampaign.getState().fs;
  if (!fs) return base;
  const taken = namesIn(folder);
  let name = base;
  for (let n = 2; ; n++) {
    const path = joinPath(folder, `${name}${ext}`);
    if (path === except) return name;
    if (!taken.has(basename(path).toLowerCase()) && !(await fs.exists(path))) return name;
    name = `${base} ${n}`;
  }
}

/** Longest file name (without `.json`) made from a document name. */
const MAX_NAME = 100;

/**
 * The file name (without extension) for a document name: characters that file names can't hold become `-`, leading
 * dots and trailing dots and spaces go, names Windows reserves (CON, NUL, COM1, …) get a `-` and long names are cut.
 * Empty when nothing usable is left.
 */
export function fileBaseFor(name: string): string {
  let base = name
    .trim()
    .replace(/\.(json|md|markdown)$/i, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_NAME)
    .replace(/^[.\s]+/, '')
    .replace(/[.\s]+$/, '');
  if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(base)) base += '-';
  return base;
}

export async function createNamed(kind: QuickKind): Promise<string | null> {
  const campaign = useCampaign.getState();
  if (!campaign.fs?.writable) return null;
  const parent = campaign.currentFolder();
  const name = await freeName(parent, DEFAULT_NAMES[kind], undefined, kind === 'text' ? '.md' : '.json');
  const path = await campaign.createFile(parent, name, kind);
  if (!path) return null;
  naming.add(path);
  focusing.add(path);
  useWorkspace.getState().openFile(path, { mode: 'edit', newTab: true });
  return path;
}

/** Renames `path` after the document name `name`, to a free file name in the same folder; the new path or null. */
async function renameToName(path: string, name: string): Promise<string | null> {
  const campaign = useCampaign.getState();
  if (!campaign.fs?.writable) return null;
  const base = fileBaseFor(name);
  const current = displayName(path);
  // A change in letter case only is left alone: case-insensitive folders could not hold both names during the move.
  if (!base || base.toLowerCase() === current.toLowerCase()) return null;
  // Save the typed name first, so the renamed file has it.
  await flushAll();
  const ext = isMarkdownPath(path) ? (path.match(/\.[^.]+$/)?.[0] ?? '.md') : '.json';
  const target = await freeName(dirname(path), base, path, ext);
  if (target === current) return null;
  return useCampaign.getState().rename(path, `${target}${ext}`);
}

/** Renames a file created by `createNamed` after the name typed into its view (once). */
export async function renameAfter(path: string, name: string): Promise<void> {
  if (!naming.delete(path)) return;
  await renameToName(path, name);
}

/**
 * Called when the name at the top of a document was edited: a file just created from the toolbar is always renamed
 * after it, any other `.json` file when *Rename files with their documents* is on and the name changed.
 */
export async function renameWithName(path: string, name: string, before: string): Promise<void> {
  if (naming.has(path)) return renameAfter(path, name);
  // A text's title is its file name, so editing it always renames the file; data files follow the setting.
  if (!isMarkdownPath(path) && !useSettings.getState().renameFileWithName) return;
  if (!/\.(json|md|markdown)$/i.test(path) || name.trim() === before.trim()) return;
  await renameToName(path, name);
}

/**
 * For the name field of a view: a ref that focuses and selects it when the file was just created from the
 * toolbar, and a commit handler (blur / Enter) that renames the file after the name (see `renameWithName`).
 */
export function useNameField(path: string | undefined) {
  const inputRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (!input || !path || !focusing.delete(path)) return;
      input.focus();
      input.select();
    },
    [path],
  );
  const onCommit = useCallback(
    (name: string, before: string) => path && void renameWithName(path, name, before),
    [path],
  );
  /** The title opens as an input right away while its name waits to be typed (see `TitleField`). */
  const startEditing = !!path && focusing.has(path);
  return { inputRef, onCommit, startEditing };
}

/** For tests. */
export function resetNaming(): void {
  naming.clear();
  focusing.clear();
}
