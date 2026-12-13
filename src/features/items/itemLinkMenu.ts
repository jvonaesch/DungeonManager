import type { MenuEntry } from '../../app/menu/menuStore';
import type { EquipmentItem } from '../../types/statSheet';
import { useWorkspace } from '../workspace/workspaceStore';
import { openItemLibrary } from '../library/libraryPicker';
import {
  ITEM_LINKED_FIELDS,
  globalItemLink,
  itemLinkWhere,
  libraryItemLink,
  setItemSync,
  unlinkItem,
  type ItemLookup,
} from './itemLinks';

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
  if (!link)
    return [
      {
        label: 'Link to library item…',
        icon: 'link',
        onSelect: () =>
          openItemLibrary((entry, scope) => {
            // The link follows the item by name, in the library it was picked from (the global one is the top).
            const base = Object.fromEntries(ITEM_LINKED_FIELDS.map((f) => [f, undefined]));
            const next = scope === 'global' ? globalItemLink(entry.name) : libraryItemLink(entry.name);
            const record = entry as unknown as Record<string, unknown>;
            const content = Object.fromEntries(
              ITEM_LINKED_FIELDS.filter((f) => record[f] !== undefined).map((f) => [f, record[f]]),
            );
            apply({ ...item, ...base, ...content, link: next } as T);
          }),
      },
    ];
  const where = itemLinkWhere(link);
  return [
    {
      label: link.sync ? `Updates from the ${where}` : `Keeps its own copy (${where} link)`,
      icon: link.sync ? 'check' : 'link',
      onSelect: () => apply(setItemSync(item, !link.sync, lookup)),
    },
    ...(link.file
      ? [
          {
            label: 'Open card index',
            icon: 'cards' as const,
            onSelect: () => useWorkspace.getState().openFile(link.file!, { newTab: true }),
          },
        ]
      : []),
    { label: 'Unlink', icon: 'link', onSelect: () => apply(unlinkItem(item, lookup)) },
  ];
}
