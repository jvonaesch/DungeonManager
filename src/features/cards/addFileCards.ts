import type { CardIndex } from '../../types/cardIndex';
import type { ItemFile } from '../../types/item';
import type { TreeNode } from '../campaign/fs/types';
import { displayName } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { itemFileLink } from '../items/itemLinks';
import { isPicture } from '../text/editorWidgets';
import { addCard, fileCard, itemCard, pictureCard, statCard } from './cardEdits';

/**
 * Adds cards for campaign files to a card index: a stat card for a stat sheet, an item card linked to an item file
 * a picture card for an image and a file card (a preview of the file's own view) for anything else. A sheet or file that already has a card is
 * skipped. See docs/data/Card Index Format.md
 */
export async function addFileCards(index: CardIndex, paths: string[], at?: number): Promise<CardIndex> {
  let next = index;
  const docs = useDocuments.getState();
  let position = at;
  for (const p of paths) {
    if (isPicture(p)) {
      if (next.cards.some((c) => c.kind === 'picture' && c.file === p)) continue;
      next = addCard(next, pictureCard(next, p, displayName(p)), position);
      if (position !== undefined) position += 1;
      continue;
    }
    await docs.load(p);
    const doc = useDocuments.getState().docs[p];
    if (!doc) continue;
    if (doc.parsed.status === 'valid' && doc.parsed.type === 'item') {
      next = addCard(
        next,
        itemCard(next, {
          ...(doc.parsed.data as ItemFile),
          link: itemFileLink(p, true, (doc.parsed.data as ItemFile).link),
        }),
        position,
      );
    } else if (doc.parsed.status === 'valid' && doc.parsed.type === 'statSheet') {
      if (next.cards.some((c) => c.kind === 'stat' && c.file === p)) continue;
      next = addCard(next, statCard(next, p, doc.parsed.data as { name: string }), position);
    } else {
      if (next.cards.some((c) => c.kind === 'file' && c.file === p && !c.heading)) continue;
      next = addCard(next, fileCard(next, p, displayName(p)), position);
    }
    if (position !== undefined) position += 1;
  }
  return next;
}

/** Paths of all folders in the tree. */
export function listFolders(nodes: TreeNode[]): string[] {
  return nodes.flatMap((n) => (n.kind === 'directory' ? [n.path, ...listFolders(n.children)] : []));
}
