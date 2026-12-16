import { useEffect, useState } from 'react';
import type { StoreApi, UseBoundStore } from 'zustand';
import type { MenuEntry } from '../../app/menu/menuStore';
import { useCampaign } from '../campaign/campaignStore';
import type { LibraryScope, LibraryState } from './libraryStore';

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * Save-to-library entries for a feature, spell, item, table or sheet (`onSaved` lets stat sheet rows link themselves to what they saved): the menu items (campaign, global) and the
 * "Saved to …" note that lights up for a moment after saving. Used by the bookmark button and by the row menu.
 */
export function useSaveToLibrary<T extends { name: string }>(
  entry: T,
  library: UseBoundStore<StoreApi<LibraryState<T>>>,
  /** Called after the entry was saved, e.g. to link the saved entry to the library it went into. */
  onSaved?: (scope: LibraryScope) => void,
  /** A library to leave out of the menu (the one the entry already updates from). */
  hide?: LibraryScope,
) {
  const [saved, setSaved] = useState<LibraryScope | null>(null);
  const hasCampaign = useCampaign((s) => !!s.fs);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 2500);
    return () => clearTimeout(t);
  }, [saved]);

  async function save(scope: LibraryScope) {
    if (await library.getState().save(scope, entry)) {
      setSaved(scope);
      onSaved?.(scope);
    }
  }

  function menuLabel(scope: LibraryScope) {
    const { campaign, global } = library.getState();
    const exists = (scope === 'global' ? global : campaign).some((e) => key(e.name) === key(entry.name));
    const where = scope === 'global' ? 'global library' : 'campaign library';
    return exists ? `Update in ${where}` : `Save to ${where}`;
  }

  const disabled = !entry.name.trim();
  // The global library is the top of the hierarchy, so it is listed first.
  const items: MenuEntry[] = [
    ...(hide !== 'global'
      ? [{ label: menuLabel('global'), icon: 'book' as const, disabled, onSelect: () => void save('global') }]
      : []),
    ...(hasCampaign && hide !== 'campaign'
      ? [{ label: menuLabel('campaign'), icon: 'bookmark' as const, disabled, onSelect: () => void save('campaign') }]
      : []),
  ];
  const note = saved ? (saved === 'global' ? 'Saved to global library' : 'Saved to campaign library') : '';
  return { items, saved, note };
}

/**
 * Save-to-library menu entries without a hook, for menus built when they open (the item menu of a stat sheet).
 * `onSaved` runs after a successful save;
 */
export function saveToLibraryEntries<T extends { name: string }>(
  entry: T,
  library: UseBoundStore<StoreApi<LibraryState<T>>>,
  onSaved?: (scope: LibraryScope) => void,
  /** A library to leave out of the menu (the one the entry already updates from). */
  hide?: LibraryScope,
): MenuEntry[] {
  const { campaign, global } = library.getState();
  const hasCampaign = !!useCampaign.getState().fs;
  const disabled = !entry.name.trim();
  const label = (scope: LibraryScope) => {
    const exists = (scope === 'global' ? global : campaign).some((e) => key(e.name) === key(entry.name));
    return `${exists ? 'Update in' : 'Save to'} ${scope === 'global' ? 'global library' : 'campaign library'}`;
  };
  const save = async (scope: LibraryScope) => {
    if (await library.getState().save(scope, entry)) onSaved?.(scope);
  };
  return [
    ...(hide !== 'global'
      ? [{ label: label('global'), icon: 'book' as const, disabled, onSelect: () => void save('global') }]
      : []),
    ...(hasCampaign && hide !== 'campaign'
      ? [{ label: label('campaign'), icon: 'bookmark' as const, disabled, onSelect: () => void save('campaign') }]
      : []),
  ];
}
