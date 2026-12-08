import { onPathEvent } from '../campaign/events';
import { useCampaign } from '../campaign/campaignStore';
import { isInside, rebasePath } from '../campaign/fs/paths';
import type { CampaignFs } from '../campaign/fs/types';
import { useDocuments } from '../documents/documentStore';
import { parseDataFile, serializeDataFile } from '../../types/dataFile';
import type { Initiative } from '../../types/initiative';
import { jsonFiles } from './sheetFiles';

/**
 * Keeps `statSheet` links in initiative files pointing at their sheets when a sheet (or a folder with sheets)
 * is renamed or moved in the sidebar. See docs/data/Initiative Format.md#Linked stat sheets
 */

/** The initiative with links into `from` rewritten to `to`, or null when no link changes. */
export function relinkInitiative(init: Initiative, from: string, to: string): Initiative | null {
  let changed = false;
  const participants = init.participants.map((p) => {
    if (!p.statSheet || !isInside(p.statSheet, from)) return p;
    changed = true;
    return { ...p, statSheet: rebasePath(p.statSheet, from, to) };
  });
  return changed ? { ...init, participants } : null;
}

/** Rewrites the links in every initiative file of the campaign. Open files go through the document store. */
export async function updateSheetLinks(fs: CampaignFs, from: string, to: string): Promise<number> {
  if (!fs.writable) return 0;
  let updated = 0;
  for (const { path } of jsonFiles(await fs.readTree())) {
    try {
      const doc = useDocuments.getState().docs[path];
      const parsed = doc ? doc.parsed : parseDataFile((await fs.readText(path)).text);
      if (parsed.status !== 'valid' || parsed.type !== 'initiative') continue;
      const next = relinkInitiative(parsed.data as Initiative, from, to);
      if (!next) continue;
      if (doc) useDocuments.getState().setText(path, serializeDataFile(next));
      else await fs.writeText(path, serializeDataFile(next));
      updated++;
    } catch {
      // A file that cannot be read or written keeps its old links ("Sheet not found" in the view).
    }
  }
  return updated;
}

/** Runs after the other listeners (open tabs and documents follow the move first). */
onPathEvent((event) => {
  const fs = useCampaign.getState().fs;
  if (event.type !== 'moved' || !fs) return;
  void Promise.resolve().then(() => updateSheetLinks(fs, event.from, event.to));
});
