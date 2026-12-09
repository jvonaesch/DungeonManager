import { useEffect, useState } from 'react';
import type { TreeNode } from '../campaign/fs/types';
import { useCampaign } from '../campaign/campaignStore';
import { parseDataFile } from '../../types/dataFile';
import type { StatSheet } from '../../types/statSheet';
import type { Party } from '../../types/party';

/**
 * Finds the stat sheets and parties of the campaign, for the "from stat sheet" pickers of the Initiative and
 * Party views. Files are read once per modification time. See docs/ui/Initiative View.md#Adding participants
 */
export interface SheetFile {
  path: string;
  sheet: StatSheet;
}
export interface PartyFile {
  path: string;
  party: Party;
}
export interface CampaignFiles {
  sheets: SheetFile[];
  parties: PartyFile[];
}
type Parsed = { kind: 'sheet'; sheet: StatSheet } | { kind: 'party'; party: Party } | null;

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

const cache = new Map<string, { lastModified: number; parsed: Parsed }>();

/** The stat sheets and parties of the campaign, in tree order; null while loading or when not enabled. */
export function useCampaignFiles(enabled: boolean): CampaignFiles | null {
  const fs = useCampaign((s) => s.fs);
  const tree = useCampaign((s) => s.tree);
  const [files, setFiles] = useState<CampaignFiles | null>(null);

  useEffect(() => {
    if (!enabled || !fs) return;
    let cancelled = false;
    void (async () => {
      const found: CampaignFiles = { sheets: [], parties: [] };
      for (const { path, lastModified } of jsonFiles(tree)) {
        let entry = cache.get(path);
        if (!entry || entry.lastModified !== lastModified) {
          let parsed: Parsed = null;
          try {
            const result = parseDataFile((await fs.readText(path)).text);
            if (result.status === 'valid' && result.type === 'statSheet')
              parsed = { kind: 'sheet', sheet: result.data as StatSheet };
            else if (result.status === 'valid' && result.type === 'party')
              parsed = { kind: 'party', party: result.data as Party };
          } catch {
            parsed = null;
          }
          entry = { lastModified, parsed };
          cache.set(path, entry);
        }
        if (entry.parsed?.kind === 'sheet') found.sheets.push({ path, sheet: entry.parsed.sheet });
        else if (entry.parsed?.kind === 'party') found.parties.push({ path, party: entry.parsed.party });
      }
      if (!cancelled) setFiles(found);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, fs, tree]);

  return enabled ? files : null;
}

/** Only the stat sheets of the campaign. */
export function useStatSheetFiles(enabled: boolean): SheetFile[] | null {
  return useCampaignFiles(enabled)?.sheets ?? null;
}
