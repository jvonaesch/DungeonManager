import { parseDataFile } from '../../types/dataFile';
import type { Party } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import type { CampaignFs } from '../campaign/fs/types';
import { REST_LABELS, restMessage, restSheet, type RestKind } from '../stat-sheet/rest';

/**
 * Reading dropped files for parties and initiatives: a stat sheet stands for itself, a party for its members.
 * See docs/ui/Party View.md
 */
export type DroppedSheets = { ok: true; sheets: { path: string; sheet: StatSheet }[] } | { ok: false; error: string };

async function readSheet(fs: CampaignFs, path: string): Promise<StatSheet | null> {
  try {
    const parsed = parseDataFile((await fs.readText(path)).text);
    return parsed.status === 'valid' && parsed.type === 'statSheet' ? (parsed.data as StatSheet) : null;
  } catch {
    return null;
  }
}

/** The stat sheets a dropped file stands for. Members of a party that are missing or broken are skipped. */
export async function readDroppedSheets(fs: CampaignFs, path: string): Promise<DroppedSheets> {
  let parsed;
  try {
    parsed = parseDataFile((await fs.readText(path)).text);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (parsed.status === 'valid' && parsed.type === 'statSheet')
    return { ok: true, sheets: [{ path, sheet: parsed.data as StatSheet }] };
  if (parsed.status === 'valid' && parsed.type === 'party') {
    const sheets: { path: string; sheet: StatSheet }[] = [];
    for (const member of (parsed.data as Party).members) {
      const sheet = await readSheet(fs, member);
      if (sheet) sheets.push({ path: member, sheet });
    }
    return { ok: true, sheets };
  }
  return { ok: false, error: 'Only stat sheets and parties can be added here.' };
}

/** Rests every given sheet; returns the changed sheets by path and one message for all of them. */
export function restParty(
  sheets: { path: string; sheet: StatSheet }[],
  kind: RestKind,
): { changed: { path: string; sheet: StatSheet }[]; message: string } {
  const changed: { path: string; sheet: StatSheet }[] = [];
  const parts: string[] = [];
  for (const { path, sheet } of sheets) {
    const result = restSheet(sheet, kind);
    if (result.sheet !== sheet) changed.push({ path, sheet: result.sheet });
    if (result.restored.length) parts.push(`${sheet.name || 'Unnamed'} (${result.restored.join(', ')})`);
  }
  return { changed, message: parts.length ? `${REST_LABELS[kind]}: ${parts.join('; ')}.` : restMessage(kind, []) };
}
