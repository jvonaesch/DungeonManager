import type { CardIndex } from '../../types/cardIndex';
import { parseDataFile, type ParsedFile } from '../../types/dataFile';
import type { ItemFile } from '../../types/item';
import type { Feature, Spell, StatSheet } from '../../types/statSheet';
import { useCampaign } from '../campaign/campaignStore';
import { toLibraryFeature } from './featureLibrary';
import { toLibraryItem, type LibraryItem } from './itemLibrary';
import type { LibraryKind } from './libraryPicker';
import type { LibrarySpell } from './spellLibrary';
import type { TreeNode } from '../campaign/fs/types';
import { displayName } from '../campaign/fs/paths';

/**
 * Search of the campaign's files for library entries, below the global and campaign library: item files, the item,
 * spell and feature cards of card indices and the items, spells and features of stat sheets (stat sheet files
 * themselves for stat sheets). Files are read lazily, one after the other, and kept parsed until they change.
 * See docs/ui/Library.md#Files
 */

/** An entry found in a file: a copy of it, the file, where in the file and (for cards) the card's id. */
export interface FileHit<T = { name: string }> {
  entry: T;
  file: string;
  /** `Item file`, `Card index` or `Stat sheet`. */
  origin: 'Item file' | 'Card index' | 'Stat sheet';
  /** The id of the card (card indices only), so a link can point at it. */
  card?: string;
}

const key = (name: string) => name.trim().toLocaleLowerCase();

/** A spell as a library spell: without its id, kind and link. */
function librarySpell(spell: Spell & { id?: string; kind?: string }): LibrarySpell {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, kind, link, prepared, ...rest } = spell as Spell & { id?: string; kind?: string };
  return rest as LibrarySpell;
}

/** All entries of `kind` that a parsed file holds. */
export function entriesOfFile(kind: LibraryKind, file: string, parsed: ParsedFile): FileHit<{ name: string }>[] {
  if (parsed.status !== 'valid') return [];
  const hits: FileHit<{ name: string }>[] = [];
  const add = (entry: { name: string }, origin: FileHit['origin'], card?: string) => {
    if (entry.name?.trim()) hits.push({ entry, file, origin, ...(card ? { card } : {}) });
  };
  if (parsed.type === 'item') {
    if (kind === 'items') add(toLibraryItem(parsed.data as ItemFile), 'Item file');
  } else if (parsed.type === 'cardIndex') {
    for (const card of (parsed.data as CardIndex).cards) {
      if (kind === 'items' && card.kind === 'item') add(toLibraryItem(card as LibraryItem), 'Card index', card.id);
      else if (kind === 'spells' && card.kind === 'spell')
        add(librarySpell(card as unknown as Spell), 'Card index', card.id);
      else if (kind === 'features' && card.kind === 'feature')
        add(toLibraryFeature(card as unknown as Feature), 'Card index', card.id);
    }
  } else if (parsed.type === 'statSheet') {
    const sheet = parsed.data as StatSheet;
    if (kind === 'sheets') add(sheet, 'Stat sheet');
    if (kind === 'items') for (const item of sheet.equipment ?? []) add(toLibraryItem(item), 'Stat sheet');
    if (kind === 'spells') for (const spell of sheet.spellcasting?.spells ?? []) add(librarySpell(spell), 'Stat sheet');
    if (kind === 'features') for (const feature of sheet.features) add(toLibraryFeature(feature), 'Stat sheet');
  }
  return hits;
}

/** Whether the entry's name (or, for item files and stat sheets, the file's name) matches every word of the query. */
export function matchesQuery(name: string, query: string): boolean {
  const words = key(query).split(/\s+/).filter(Boolean);
  const text = key(name);
  return words.every((w) => text.includes(w));
}

interface Cached {
  lastModified: number;
  parsed: ParsedFile;
}
const cache = new Map<string, Cached>();

/** The parsed data file at `path`, read again when the file changed; null when it is not a readable data file. */
async function readParsed(path: string, lastModified: number): Promise<ParsedFile | null> {
  const hit = cache.get(path);
  if (hit && hit.lastModified === lastModified) return hit.parsed;
  const fs = useCampaign.getState().fs;
  if (!fs) return null;
  try {
    const { text } = await fs.readText(path);
    const parsed = parseDataFile(text);
    cache.set(path, { lastModified, parsed });
    return parsed;
  } catch {
    return null;
  }
}

function jsonFiles(tree: TreeNode[]): { path: string; lastModified: number }[] {
  const out: { path: string; lastModified: number }[] = [];
  const walk = (nodes: TreeNode[]) => {
    for (const n of nodes) {
      if (n.kind === 'directory') walk(n.children);
      else if (/\.json$/i.test(n.path)) out.push({ path: n.path, lastModified: n.lastModified });
    }
  };
  walk(tree);
  return out;
}

/**
 * Looks through the campaign's data files for entries of `kind` whose name matches `query`, calling `onHits` with
 * everything found so far after each file that added something. Stops when `cancelled()` turns true or after `limit`
 * hits. Resolves when done.
 */
export async function searchFiles(
  kind: LibraryKind,
  query: string,
  onHits: (hits: FileHit[]) => void,
  cancelled: () => boolean,
  limit = 40,
): Promise<void> {
  if (!query.trim()) return;
  const found: FileHit[] = [];
  for (const { path, lastModified } of jsonFiles(useCampaign.getState().tree)) {
    if (cancelled() || found.length >= limit) return;
    const parsed = await readParsed(path, lastModified);
    if (!parsed || cancelled()) continue;
    const before = found.length;
    for (const hit of entriesOfFile(kind, path, parsed)) {
      const fileName = hit.origin === 'Item file' ? (path.split('/').pop() ?? '') : '';
      if (matchesQuery(`${hit.entry.name} ${fileName}`, query) && found.length < limit) found.push(hit);
    }
    if (found.length > before) onHits([...found]);
  }
}

/** The card of a card index with the name `name` (case ignored), for linking a spell or feature to it. */
export async function findSameNameCard(
  kind: 'spells' | 'features',
  name: string,
): Promise<{ file: string; card: string } | null> {
  if (!name.trim()) return null;
  for (const { path, lastModified } of jsonFiles(useCampaign.getState().tree)) {
    const parsed = await readParsed(path, lastModified);
    if (!parsed || parsed.status !== 'valid' || parsed.type !== 'cardIndex') continue;
    const hit = entriesOfFile(kind, path, parsed).find((h) => key(h.entry.name) === key(name) && h.card);
    if (hit?.card) return { file: path, card: hit.card };
  }
  return null;
}

/** Forgets what was read (tests). */
export const clearFileSearchCache = () => cache.clear();

/**
 * The stat sheet file of the campaign that goes by `name` (case ignored): a file named like that, else one whose sheet has
 * that name. For linking an unlinked party member to its sheet.
 */
export async function findSheetByName(name: string): Promise<string | null> {
  if (!name.trim()) return null;
  let bySheetName: string | null = null;
  for (const { path, lastModified } of jsonFiles(useCampaign.getState().tree)) {
    const parsed = await readParsed(path, lastModified);
    if (!parsed || parsed.status !== 'valid' || parsed.type !== 'statSheet') continue;
    if (key(displayName(path)) === key(name)) return path;
    if (!bySheetName && key((parsed.data as StatSheet).name) === key(name)) bySheetName = path;
  }
  return bySheetName;
}
