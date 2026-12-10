import { parseDataFile } from '../../types/dataFile';
import type { Party, PartyMember } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import type { CampaignFs } from '../campaign/fs/types';

/**
 * Reading dropped files for parties and initiatives: a stat sheet stands for itself, a party for its members.
 * See docs/ui/Party View.md
 */
export type DroppedEntry =
  { kind: 'sheet'; path: string; sheet: StatSheet } | { kind: 'member'; member: PartyMember; sheet?: StatSheet };
export type DroppedSheets = { ok: true; entries: DroppedEntry[] } | { ok: false; error: string };

/** A stat sheet read fresh from disk, or null when it is missing or not a valid stat sheet. */
export async function readSheet(fs: CampaignFs, path: string): Promise<StatSheet | null> {
  try {
    const parsed = parseDataFile((await fs.readText(path)).text);
    return parsed.status === 'valid' && parsed.type === 'statSheet' ? (parsed.data as StatSheet) : null;
  } catch {
    return null;
  }
}

/**
 * What a dropped file stands for: a stat sheet, or the members of a party (each with its sheet when it has one).
 * Synced members whose sheet is missing or broken are skipped; synced members take their sheet's name.
 */
export async function readDroppedSheets(fs: CampaignFs, path: string): Promise<DroppedSheets> {
  let parsed;
  try {
    parsed = parseDataFile((await fs.readText(path)).text);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (parsed.status === 'valid' && parsed.type === 'statSheet')
    return { ok: true, entries: [{ kind: 'sheet', path, sheet: parsed.data as StatSheet }] };
  if (parsed.status === 'valid' && parsed.type === 'party') {
    const entries: DroppedEntry[] = [];
    for (const member of (parsed.data as Party).members) {
      const sheet = member.statSheet ? await readSheet(fs, member.statSheet) : null;
      if (member.sync && !sheet) continue;
      const named = member.sync && sheet ? { ...member, name: sheet.name.trim() || member.name } : member;
      entries.push({ kind: 'member', member: named, ...(sheet ? { sheet } : {}) });
    }
    return { ok: true, entries };
  }
  return { ok: false, error: 'Only stat sheets and parties can be added here.' };
}

/**
 * Several files dropped at once (a selection dragged from the sidebar): the entries of every file that can be
 * added, in order, and the first error. `skip` leaves out a path (e.g. the party a selection is dropped on).
 */
export async function readDroppedFiles(
  fs: CampaignFs,
  paths: string[],
  skip?: string,
): Promise<{ entries: DroppedEntry[]; error: string | null }> {
  const entries: DroppedEntry[] = [];
  let error: string | null = null;
  for (const path of paths) {
    if (path === skip) continue;
    const result = await readDroppedSheets(fs, path);
    if (result.ok) entries.push(...result.entries);
    else error ??= result.error;
  }
  return { entries, error };
}
