import { cardIndexSchema, type CardIndex } from '../../types/cardIndex';
import { tablesSchema, type RollTable, type Tables } from '../../types/tables';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';

/**
 * The table an entry stands for in another tables file (`tableFile` and `table` of the entry), read from the open
 * document or from the file. Null when the file or the table is not there (or the file is not a tables file).
 * See docs/ui/Random Tables View.md#Table entries
 */
export async function loadRemoteTable(file: string, id: string): Promise<{ title: string; table: RollTable } | null> {
  try {
    const fs = useCampaign.getState().fs;
    const text = useDocuments.getState().docs[file]?.text ?? (await fs?.readText(file))?.text;
    if (text === undefined) return null;
    const parsed = tablesSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return null;
    const table = parsed.data.tables.find((t) => t.id === id);
    return table ? { title: parsed.data.name.trim() || file, table } : null;
  } catch {
    return null;
  }
}

/** The Random Tables file at `path` (open document or file), or null when it is not one. */
export async function loadTablesFile(path: string): Promise<Tables | null> {
  try {
    const text = useDocuments.getState().docs[path]?.text ?? (await useCampaign.getState().fs?.readText(path))?.text;
    const parsed = tablesSchema.safeParse(JSON.parse(text ?? ''));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The Card Index file at `path` (open document or file), or null when it is not one. */
export async function loadCardIndexFile(path: string): Promise<CardIndex | null> {
  try {
    const text = useDocuments.getState().docs[path]?.text ?? (await useCampaign.getState().fs?.readText(path))?.text;
    const parsed = cardIndexSchema.safeParse(JSON.parse(text ?? ''));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * The name of the table `id` in the file at `path`: a table of a Random Tables file or a table card of a Card Index
 * (the names the links `[[File#Name]]` use), or null when there is none.
 */
export async function loadTableName(path: string, id: string): Promise<string | null> {
  const tables = await loadTablesFile(path);
  if (tables) return tables.tables.find((t) => t.id === id)?.name.trim() || null;
  const card = (await loadCardIndexFile(path))?.cards.find((c) => c.id === id);
  return card && 'name' in card ? card.name.trim() || null : null;
}

/** A card index parsed from document text (nothing for text that is not one). */
export function loadOpenCardIndex(text: string | undefined): CardIndex | null {
  try {
    const parsed = cardIndexSchema.safeParse(JSON.parse(text ?? ''));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
