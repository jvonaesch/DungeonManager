import { onPathEvent } from '../campaign/events';
import { useCampaign } from '../campaign/campaignStore';
import { isInside, rebasePath } from '../campaign/fs/paths';
import type { CampaignFs, TreeNode } from '../campaign/fs/types';
import { useDocuments } from './documentStore';

/**
 * Keeps references between campaign files pointing at their files when a file or folder is renamed or moved in the
 * sidebar: stat sheets in initiatives and parties, portraits of stat sheets, and any reference a future file type
 * stores. It does not need to know the file types: every string value in a JSON file that is the path of a file
 * inside the moved file or folder is rewritten. See docs/concepts/Documents.md#Renames and deletions
 */

/** A string counts as a reference when it is a path to a file (has an extension) inside `from`. */
export function isReferenceInto(value: string, from: string): boolean {
  return from !== '' && isInside(value, from) && /\.[a-z0-9]+$/i.test(value);
}

/** `value` with references into `from` rewritten to `to` (deeply, object keys untouched), or null when none changes. */
export function rebaseReferences(value: unknown, from: string, to: string): unknown {
  let changed = false;
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (!isReferenceInto(v, from)) return v;
      changed = true;
      return rebasePath(v, from, to);
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const next = walk(value);
  return changed ? next : null;
}

function jsonPaths(nodes: TreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.kind === 'directory' ? jsonPaths(node.children) : node.name.toLowerCase().endsWith('.json') ? [node.path] : [],
  );
}

/**
 * Rewrites the references in every JSON file of the campaign, keeping the file's indentation. Open files go
 * through the document store (so they autosave and can be undone). Returns how many files changed.
 */
export async function updateReferences(fs: CampaignFs, from: string, to: string): Promise<number> {
  if (!fs.writable) return 0;
  let updated = 0;
  for (const path of jsonPaths(await fs.readTree())) {
    try {
      const doc = useDocuments.getState().docs[path];
      const text = doc ? doc.text : (await fs.readText(path)).text;
      const next = rebaseReferences(JSON.parse(text), from, to);
      if (next === null) continue;
      const indent = text.match(/^[{[]\r?\n([ \t]+)/)?.[1] ?? 2;
      const serialized = JSON.stringify(next, null, indent) + '\n';
      if (doc) useDocuments.getState().setText(path, serialized);
      else await fs.writeText(path, serialized);
      updated++;
    } catch {
      // A file that cannot be read, parsed or written keeps its old references (e.g. "Sheet not found").
    }
  }
  return updated;
}

/** Runs after the other listeners (open tabs and documents follow the move first). */
onPathEvent((event) => {
  const fs = useCampaign.getState().fs;
  if (event.type !== 'moved' || !fs) return;
  void Promise.resolve().then(() => updateReferences(fs, event.from, event.to));
});
