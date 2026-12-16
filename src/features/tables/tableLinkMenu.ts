import type { MenuEntry } from '../../app/menu/menuStore';
import type { RollTable } from '../../types/tables';
import { openTableLibrary } from '../library/libraryPicker';
import { openLinkSource } from '../library/LinkedName';
import { sameNameEntries } from '../library/sameNameLinks';
import { useTableLibrary } from '../library/tableLibrary';
import { linkedTable, setTableSync, tableLinkWhere, unlinkTable, type TableLookup } from './tableLinks';

type Linkable = Pick<RollTable, 'id' | 'name' | 'link'> & Partial<RollTable>;

/** Whether two names differ (ignoring case): only then the menu names the source. */
const differs = (a: string, b: string) => a.trim().toLocaleLowerCase() !== b.trim().toLocaleLowerCase();

/**
 * The link options in the menu of a table card: for a linked card whether it updates from its source, opening the
 * library entry and unlinking; for any other card linking it to a library table (direct entries for a table of the same
 * name). `apply` stores the changed card. See docs/ui/Library Links.md#Random tables
 */
export function tableLinkEntries<T extends Linkable>(
  table: T,
  lookup: TableLookup,
  apply: (next: T) => void,
): MenuEntry[] {
  const link = table.link;
  if (!link) {
    return [
      ...sameNameEntries(table.name, useTableLibrary, (entry, scope) => apply(linkedTable(table, entry, scope))),
      {
        label: 'Link to library table…',
        icon: 'link',
        onSelect: () => openTableLibrary((entry, scope) => apply(linkedTable(table, entry, scope ?? 'campaign'))),
      },
    ];
  }
  const where = tableLinkWhere(link);
  const target = link.global ?? link.library ?? '';
  return [
    {
      label: `Linked to ${where}${differs(target, table.name) ? ` (${target})` : ''}`,
      icon: 'link',
      submenu: [
        {
          label: link.sync ? `Updates from the ${where}` : `Keeps its own copy (${where} link)`,
          icon: link.sync ? 'check' : 'link',
          onSelect: () => apply(setTableSync(table, !link.sync, lookup)),
        },
        { label: 'Open library entry', icon: 'book', onSelect: () => openLinkSource(link, 'tables') },
        { label: 'Unlink', icon: 'link', onSelect: () => apply(unlinkTable(table, lookup)) },
      ],
    },
  ];
}
