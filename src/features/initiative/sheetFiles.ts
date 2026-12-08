import { useEffect, useState } from 'react';
import type { TreeNode } from '../campaign/fs/types';
import { useCampaign } from '../campaign/campaignStore';
import { parseDataFile } from '../../types/dataFile';
import type { StatSheet } from '../../types/statSheet';

/**
 * Finds the stat sheets of the campaign, for the "add from stat sheet" picker of the Initiative view.
 * Files are read once per modification time. See docs/ui/Initiative View.md#Adding participants
 */
export interface SheetFile {
  path: string;
  sheet: StatSheet;
}

/** All `.json` files in the tree, depth first. */
export function jsonFiles(nodes: TreeNode[]): { path: string; lastModified: number }[] {
  const files: { path: string; lastModified: number }[] = [];
  for (const node of nodes) {
    if (node.kind === 'directory') files.push(...jsonFiles(node.children));
    else if (node.name.toLowerCase().endsWith('.json'))
      files.push({ path: node.path, lastModified: node.lastModified });
  }
  return files;
}

const cache = new Map<string, { lastModified: number; sheet: StatSheet | null }>();

export function useStatSheetFiles(enabled: boolean): SheetFile[] | null {
  const fs = useCampaign((s) => s.fs);
  const tree = useCampaign((s) => s.tree);
  const [files, setFiles] = useState<SheetFile[] | null>(null);

  useEffect(() => {
    if (!enabled || !fs) return;
    let cancelled = false;
    void (async () => {
      const found: SheetFile[] = [];
      for (const { path, lastModified } of jsonFiles(tree)) {
        let entry = cache.get(path);
        if (!entry || entry.lastModified !== lastModified) {
          try {
            const parsed = parseDataFile((await fs.readText(path)).text);
            const sheet = parsed.status === 'valid' && parsed.type === 'statSheet' ? (parsed.data as StatSheet) : null;
            entry = { lastModified, sheet };
          } catch {
            entry = { lastModified, sheet: null };
          }
          cache.set(path, entry);
        }
        if (entry.sheet) found.push({ path, sheet: entry.sheet });
      }
      if (!cancelled) setFiles(found);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, fs, tree]);

  return enabled ? files : null;
}
