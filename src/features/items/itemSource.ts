import { serializeDataFile } from '../../types/dataFile';
import type { CardIndex } from '../../types/cardIndex';
import type { ItemFile } from '../../types/item';
import type { EquipmentItem, ItemLink } from '../../types/statSheet';
import { updateCard } from '../cards/cardEdits';
import { useDocuments } from '../documents/documentStore';
import { useItemLibrary, type LibraryItem } from '../library/itemLibrary';
import { effectiveItemLink, itemLinkSource, type ItemLookup } from './itemLinks';

/**
 * Editing a synced item edits its source: the item shows the content of the item it follows, so a change made on the
 * item card is written to that source (the global or campaign library, or an item card of another index), where it
 * changes the item for everyone who follows it. See docs/ui/Item Links.md#Editing a linked item
 */
export type ItemSource =
  | { kind: 'library'; scope: 'global' | 'campaign'; name: string }
  | { kind: 'card'; file: string; id: string }
  | { kind: 'file'; file: string };

const MAX_CHAIN = 5;

/** The item that holds the content `item` shows: the end of its chain of synced links. */
export function itemSourceOf(item: Pick<EquipmentItem, 'link'>, lookup: ItemLookup): ItemSource | undefined {
  let link: ItemLink | undefined = item.link;
  for (let depth = 0; link?.sync && depth < MAX_CHAIN; depth++) {
    link = effectiveItemLink(link, lookup);
    const found = itemLinkSource(link, lookup);
    if (!found) return undefined;
    const next = (found as { link?: ItemLink }).link;
    if (next?.sync) {
      link = next;
      continue;
    }
    if (link.file && link.item) return { kind: 'card', file: link.file, id: link.item };
    if (link.file) return { kind: 'file', file: link.file };
    if (link.library) return { kind: 'library', scope: 'campaign', name: link.library };
    if (link.global) return { kind: 'library', scope: 'global', name: link.global };
    return undefined;
  }
  return undefined;
}

/** What the banner on a card says is being edited, e.g. `the global library`. */
export function describeItemSource(source: ItemSource): string {
  if (source.kind === 'card') return `the card index ${source.file}`;
  if (source.kind === 'file') return `the item file ${source.file}`;
  return source.scope === 'global' ? 'the global library' : 'the campaign library';
}

/** Whether the item's name can be changed through its source: links to a library item follow it by name. */
export const itemNameEditable = (source: ItemSource) => source.kind !== 'library';

/** Writes a change of an item's fields to its source. */
export async function writeItemSource(source: ItemSource, patch: Partial<EquipmentItem>): Promise<void> {
  const { id: _id, link: _link, quantity: _quantity, ...fields } = patch as Partial<EquipmentItem> & { id?: string };
  void _id;
  void _link;
  void _quantity;
  if (source.kind === 'library') {
    const { name: _name, ...rest } = fields;
    void _name;
    const store = useItemLibrary.getState();
    const entry = (source.scope === 'global' ? store.global : store.campaign).find(
      (i) => i.name.trim().toLocaleLowerCase() === source.name.trim().toLocaleLowerCase(),
    );
    if (entry) await store.update(source.scope, entry.name, { ...entry, ...rest } as LibraryItem);
    return;
  }
  const docs = useDocuments.getState();
  if (!docs.docs[source.file]) await docs.load(source.file);
  const doc = useDocuments.getState().docs[source.file];
  if (source.kind === 'file') {
    if (doc?.parsed.status !== 'valid' || doc.parsed.type !== 'item') return;
    const next = { ...(doc.parsed.data as ItemFile), ...fields } as ItemFile;
    // An emptied field is removed from the file, like on a card.
    for (const [k, v] of Object.entries(fields)) if (v === undefined) delete (next as Record<string, unknown>)[k];
    useDocuments.getState().setText(source.file, serializeDataFile(next));
    return;
  }
  if (doc?.parsed.status !== 'valid' || doc.parsed.type !== 'cardIndex') return;
  const next = updateCard(doc.parsed.data as CardIndex, source.id, fields as never);
  useDocuments.getState().setText(source.file, serializeDataFile(next));
}
