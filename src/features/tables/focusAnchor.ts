import { findCard, findSpell, findTable, parseSpellList } from '../text/anchors';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { loadCardIndexFile, loadTablesFile } from './remoteTable';
import { useTableFocus } from './tableFocus';

/** The spell list at `path` (open document or file), or null when it is not one. */
async function loadSpellListFile(path: string) {
  try {
    const text = useDocuments.getState().docs[path]?.text ?? (await useCampaign.getState().fs?.readText(path))?.text;
    return text === undefined ? null : parseSpellList(text);
  } catch {
    return null;
  }
}

/**
 * Asks the view of the data file `path` to scroll to the card named `heading` (a card of a Card Index, a spell of a
 * Spell List or a table of a Random Tables file) and let it flash. Does nothing when the file has no such card.
 * See docs/ui/Text View.md#Links
 */
export async function focusAnchor(path: string, heading: string): Promise<void> {
  if (!heading.trim() || !/\.json$/i.test(path)) return;
  const cards = await loadCardIndexFile(path);
  const card = cards && findCard(cards, heading);
  if (card) return useTableFocus.getState().request(path, card.id);
  const spells = await loadSpellListFile(path);
  const spell = spells && findSpell(spells, heading);
  if (spell) return useTableFocus.getState().request(path, spell.id);
  const tables = await loadTablesFile(path);
  const table = tables && findTable(tables, heading);
  if (table) useTableFocus.getState().request(path, table.id);
}
