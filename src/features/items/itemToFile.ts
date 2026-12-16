import { confirm } from '../../app/dialogs/confirmStore';
import { newItemFile } from '../../types/item';
import type { EquipmentItem, ItemLink } from '../../types/statSheet';
import { useCampaign } from '../campaign/campaignStore';
import { displayName, dirname } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { listFiles } from '../text/links';
import { itemStats } from './itemFields';
import { itemFileLink } from './itemLinks';

/**
 * Turns an item (of a stat sheet or a card index) into an item file next to the file it is in, and returns the link
 * that follows the new file (synced, keeping a library link as the fallback). The quantity stays with the sheet.
 * Null when the file could not be created. See docs/ui/Item View.md#Making an item file
 */
export async function itemToFile(path: string, item: EquipmentItem): Promise<ItemLink | null> {
  const name = item.name.trim() || 'Item';
  // An item file with that name exists: offer to link to it instead of making a second one.
  const existing = await findItemFile(name);
  if (existing) {
    const use = await confirm({
      title: 'Item file already exists',
      message: `The item file ${existing} already has the name ${name}. Link the item to it instead of creating a new file?`,
      confirmLabel: 'Use that file',
      cancelLabel: 'Not that file',
    });
    if (use) return itemFileLink(existing, true, item.link);
    const again = await confirm({
      title: 'Create another item file?',
      message: `A new item file is created next to this file and gets a number after its name.`,
      confirmLabel: 'Create file',
    });
    if (!again) return null;
  }
  const file = {
    ...newItemFile(name),
    ...(item.notes ? { notes: item.notes } : {}),
    ...(item.contents?.length ? { contents: item.contents } : {}),
    ...itemStats(item),
  };
  const created = await useCampaign.getState().createFileWith(dirname(path), name, file);
  return created ? itemFileLink(created, true, item.link) : null;
}

/** The path of an item file of the campaign whose file name is `name` (case ignored), or null. */
export async function findItemFile(name: string): Promise<string | null> {
  const wanted = name.trim().toLocaleLowerCase();
  const candidates = listFiles(useCampaign.getState().tree).filter(
    (p) => /\.json$/i.test(p) && displayName(p).trim().toLocaleLowerCase() === wanted,
  );
  for (const p of candidates) {
    await useDocuments.getState().load(p);
    const doc = useDocuments.getState().docs[p];
    if (doc?.parsed.status === 'valid' && doc.parsed.type === 'item') return p;
  }
  return null;
}
