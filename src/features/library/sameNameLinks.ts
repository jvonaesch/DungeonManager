import type { StoreApi, UseBoundStore } from 'zustand';
import type { MenuEntry } from '../../app/menu/menuStore';
import type { LibraryScope, LibraryState } from './libraryStore';

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * Menu entries that link an unlinked feature, item or spell straight to the global or campaign library entry that has
 * the same name (global first, the top of the hierarchy); none when the library has no such entry. `apply` links the
 * entry. See docs/ui/Library Links.md#Same name
 */
export function sameNameEntries<T extends { name: string }>(
  name: string,
  library: UseBoundStore<StoreApi<LibraryState<T>>>,
  apply: (entry: T, scope: LibraryScope) => void,
): MenuEntry[] {
  if (!name.trim()) return [];
  const { campaign, global } = library.getState();
  const found: { scope: LibraryScope; entry: T }[] = [];
  const g = global.find((e) => key(e.name) === key(name));
  if (g) found.push({ scope: 'global', entry: g });
  const c = campaign.find((e) => key(e.name) === key(name));
  if (c) found.push({ scope: 'campaign', entry: c });
  return found.map(({ scope, entry }) => ({
    label: `Link to “${entry.name}” in the ${scope === 'global' ? 'global' : 'campaign'} library`,
    icon: scope === 'global' ? ('book' as const) : ('bookmark' as const),
    onSelect: () => apply(entry, scope),
  }));
}
