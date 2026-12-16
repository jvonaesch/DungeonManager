import { displayName } from '../campaign/fs/paths';
import type { MenuEntry } from '../../app/menu/menuStore';
import type { EquipmentItem } from '../../types/statSheet';
import { openItemLibrary } from '../library/libraryPicker';
import { useItemLibrary, type LibraryItem } from '../library/itemLibrary';
import type { LibraryScope } from '../library/libraryStore';
import { openLinkSource } from '../library/LinkedName';
import { sameNameEntries } from '../library/sameNameLinks';
import {
  ITEM_LINKED_FIELDS,
  itemFileLink,
  globalItemLink,
  itemLinkWhere,
  libraryItemLink,
  setItemSync,
  unlinkItem,
  type ItemLookup,
} from './itemLinks';

/**
 * The entry that links an unlinked item to the item file of the campaign with the same name (`file`, found by
 * `useItemFileMatches`); the item follows the file and shows its content. None without such a file or once linked.
 * See docs/ui/Item Links.md#Same name
 */
/** Whether two names differ (ignoring case): only then the menu names the source. */
const differs = (a: string, b: string) => a.trim().toLocaleLowerCase() !== b.trim().toLocaleLowerCase();

export function itemFileEntries<T extends Linkable>(
  item: T,
  file: string | undefined,
  apply: (next: T) => void,
): MenuEntry[] {
  if (!file || item.link) return [];
  return [
    {
      label: `Link to item file “${displayName(file)}”`,
      icon: 'chest',
      onSelect: () => {
        const base = Object.fromEntries(ITEM_LINKED_FIELDS.map((f) => [f, undefined]));
        apply({ ...item, ...base, name: item.name, link: itemFileLink(file, true) } as T);
      },
    },
  ];
}

type Linkable = Pick<EquipmentItem, 'name' | 'link'>;

/**
 * The link options in the menu of an item: for a linked item whether it updates from its source, opening the card index
 * and unlinking; for any other item linking it to an item of the global or campaign library. `apply` stores the
 * changed item. See docs/ui/Item Links.md
 */
export function itemLinkEntries<T extends Linkable>(
  item: T,
  lookup: ItemLookup,
  apply: (next: T) => void,
): MenuEntry[] {
  const link = item.link;
  const linkTo = (entry: LibraryItem, scope: LibraryScope) => {
    // The link follows the item by name, in the library it was picked from (the global one is the top).
    const base = Object.fromEntries(ITEM_LINKED_FIELDS.map((f) => [f, undefined]));
    const next = scope === 'global' ? globalItemLink(entry.name) : libraryItemLink(entry.name);
    const record = entry as unknown as Record<string, unknown>;
    const content = Object.fromEntries(
      ITEM_LINKED_FIELDS.filter((f) => record[f] !== undefined).map((f) => [f, record[f]]),
    );
    apply({ ...item, ...base, ...content, link: next } as T);
  };
  if (!link)
    return [
      ...sameNameEntries(item.name, useItemLibrary, linkTo),
      { label: 'Link to library item…', icon: 'link', onSelect: () => openItemLibrary(linkTo) },
    ];
  const where = itemLinkWhere(link);
  // Everything about the link sits in one submenu named after what the item is linked to.
  const target = link.file ? displayName(link.file) : (link.global ?? link.library ?? '');
  const title = link.file
    ? `Linked to "${target}" (${where})`
    : `Linked to ${where}${differs(target, item.name) ? ` (${target})` : ''}`;
  return [
    {
      label: title,
      icon: 'link',
      submenu: [
        {
          label: link.sync ? `Updates from the ${where}` : `Keeps its own copy (${where} link)`,
          icon: link.sync ? 'check' : 'link',
          onSelect: () => apply(setItemSync(item, !link.sync, lookup)),
        },
        {
          label: link.file ? (link.item ? 'Open card index' : 'Open item file') : 'Open library entry',
          icon: link.file ? (link.item ? ('cards' as const) : ('chest' as const)) : ('book' as const),
          onSelect: () => openLinkSource(link, 'items'),
        },
        { label: 'Unlink', icon: 'link', onSelect: () => apply(unlinkItem(item, lookup)) },
      ],
    },
  ];
}
