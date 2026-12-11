import { tablesSchema, type RollTable } from '../../types/tables';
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
