import { useCallback } from 'react';
import { useCampaign } from '../campaign/campaignStore';
import { dirname, displayName, joinPath } from '../campaign/fs/paths';
import { useWorkspace } from '../workspace/workspaceStore';
import { flushAll } from './documentStore';

/**
 * The toolbar's New initiative / stat sheet / party / tables buttons create the file right away under a default name and
 * open it in edit mode with the name field focused and selected. When the name field is left (or Enter), the file
 * is renamed after the typed name. The sidebar's *New file* still asks for the name first.
 * See docs/ui/Window Layout.md#Toolbar
 */
export type QuickKind = 'initiative' | 'statSheet' | 'party' | 'tables';

export const DEFAULT_NAMES: Record<QuickKind, string> = {
  initiative: 'New initiative',
  statSheet: 'New stat sheet',
  party: 'New party',
  tables: 'New random tables',
};

/** Files whose name field still waits for its name: focused when it appears, renamed after when left. */
const naming = new Set<string>();
const focusing = new Set<string>();

/** `base`, or `base 2`, `base 3`, … whichever `<name>.json` does not exist in `folder` yet. */
async function freeName(folder: string, base: string, except?: string): Promise<string> {
  const fs = useCampaign.getState().fs;
  if (!fs) return base;
  let name = base;
  for (let n = 2; ; n++) {
    const path = joinPath(folder, `${name}.json`);
    if (path === except || !(await fs.exists(path))) return name;
    name = `${base} ${n}`;
  }
}

export async function createNamed(kind: QuickKind): Promise<string | null> {
  const campaign = useCampaign.getState();
  if (!campaign.fs?.writable) return null;
  const parent = campaign.currentFolder();
  const name = await freeName(parent, DEFAULT_NAMES[kind]);
  const path = await campaign.createFile(parent, name, kind);
  if (!path) return null;
  naming.add(path);
  focusing.add(path);
  useWorkspace.getState().openFile(path, { mode: 'edit' });
  return path;
}

/** Renames a file created by `createNamed` after the name typed into its view (once). */
export async function renameAfter(path: string, name: string): Promise<void> {
  if (!naming.delete(path)) return;
  const base = name
    .trim()
    .replace(/\.json$/i, '')
    .replace(/[\\/:*?"<>|]/g, '-');
  if (!base || base === displayName(path)) return;
  // Save the typed name first, so the renamed file has it.
  await flushAll();
  const target = await freeName(dirname(path), base, path);
  await useCampaign.getState().rename(path, `${target}.json`);
}

/**
 * For the name field of a view: a ref that focuses and selects it when the file was just created from the
 * toolbar, and a commit handler (blur / Enter) that renames the file after the name.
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
  const onCommit = useCallback((name: string) => path && void renameAfter(path, name), [path]);
  /** The title opens as an input right away while its name waits to be typed (see `TitleField`). */
  const startEditing = !!path && focusing.has(path);
  return { inputRef, onCommit, startEditing };
}

/** For tests. */
export function resetNaming(): void {
  naming.clear();
  focusing.clear();
}
