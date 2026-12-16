import type { MenuEntry } from '../../app/menu/menuStore';
import type { EquipmentItem, Feature, Spell, StatSheet } from '../../types/statSheet';
import { useCampaign } from '../campaign/campaignStore';
import { globalFeatureLink, libraryFeatureLink } from '../features/featureLinks';
import { globalItemLink, libraryItemLink } from '../items/itemLinks';
import { globalLink, libraryLink } from '../spell-list/spellLinks';
import { loadCardIndexFile } from '../tables/remoteTable';
import { listFiles } from '../text/links';
import { useWorkspace } from '../workspace/workspaceStore';
import { dropIntoFile, type DropPayload } from '../workspace/dropIntoFile';
import { pickCardIndex } from './CardIndexPicker';
import { hasFeature, useFeatureLibrary } from './featureLibrary';
import { hasItem, useItemLibrary } from './itemLibrary';
import type { LibraryKind } from './libraryPicker';
import type { LibraryScope } from './libraryStore';
import { hasSpell, useSpellLibrary } from './spellLibrary';
import { globalTableLink, libraryTableLink } from '../tables/tableLinks';
import type { RollTable } from '../../types/tables';

/** More card indexes than this are chosen in a popup with a search field instead of a submenu. */
export const MAX_SUBMENU = 8;

/** The Card Index files of the campaign (every `.json` is read until it is known not to be one). */
export async function cardIndexFiles(): Promise<string[]> {
  const files = listFiles(useCampaign.getState().tree).filter((p) => /\.json$/i.test(p));
  const checked = await Promise.all(files.map(async (path) => ((await loadCardIndexFile(path)) ? path : null)));
  return checked.filter((p): p is string => !!p);
}

/** Library kinds that have a card in a card index: spells, features, items, random tables and stat sheets (a file is made). */
export const hasCardKind = (kind: LibraryKind) => ['spells', 'features', 'items', 'tables', 'sheets'].includes(kind);

/**
 * What goes into the card index for a library entry (`scope`) or an SRD result (`'srd'`). Entries of a library are
 * linked to it; an SRD entry is saved to the campaign library first, so the card has something to link to (null when
 * that fails). A stat sheet becomes a file next to the index (`dropIntoFile`), a table is copied.
 */
async function payloadOf(
  kind: LibraryKind,
  entry: { name: string },
  scope: LibraryScope | 'srd',
): Promise<DropPayload | null> {
  const empty = { features: [], items: [], spells: [], tables: [] } as NonNullable<DropPayload['things']>;
  const base = { paths: [], member: null };
  const global = scope === 'global';
  if (kind === 'sheets') return { ...base, templates: [entry as StatSheet] };
  if (kind === 'tables') {
    if (scope === 'srd') return { ...base, things: { ...empty, tables: [entry as unknown as RollTable] } };
    const link = global ? globalTableLink(entry.name) : libraryTableLink(entry.name);
    return { ...base, things: { ...empty, tables: [{ ...(entry as unknown as RollTable), link }] } };
  }
  if (kind === 'spells') {
    if (scope === 'srd' && !(await keep(useSpellLibrary.getState(), hasSpell, entry))) return null;
    const link = global ? globalLink(entry.name) : libraryLink(entry.name);
    return { ...base, things: { ...empty, spells: [{ ...(entry as Spell), link }] } };
  }
  if (kind === 'features') {
    if (scope === 'srd' && !(await keep(useFeatureLibrary.getState(), hasFeature, entry))) return null;
    const link = global ? globalFeatureLink(entry.name) : libraryFeatureLink(entry.name);
    return { ...base, things: { ...empty, features: [{ ...(entry as Feature), link }] } };
  }
  if (scope === 'srd' && !(await keep(useItemLibrary.getState(), hasItem, entry))) return null;
  const link = global ? globalItemLink(entry.name) : libraryItemLink(entry.name);
  return { ...base, things: { ...empty, items: [{ quantity: 1, ...(entry as EquipmentItem), link }] } };
}

/** Saves an SRD entry to the campaign library unless it has one by that name already; false when saving fails. */
async function keep<T extends { name: string }>(
  library: { campaign: T[]; save: (scope: LibraryScope, entry: T) => Promise<boolean> },
  has: (list: T[], name: string) => boolean,
  entry: { name: string },
): Promise<boolean> {
  return has(library.campaign, entry.name) || (await library.save('campaign', entry as T));
}

async function addTo(file: string, kind: LibraryKind, entry: { name: string }, scope: LibraryScope | 'srd') {
  const payload = await payloadOf(kind, entry, scope);
  if (!payload) return;
  await dropIntoFile(file, payload);
  useWorkspace.getState().openFile(file, { newTab: true });
}

/**
 * The *Add to card index* entry of a library entry or SRD result: a submenu of the campaign's card indexes, or with
 * many of them a popup with a search field. The card is linked to its library entry (see `payloadOf`), and the index
 * opens afterwards. Empty where the entry has no card or the campaign is read-only.
 */
export async function addToCardIndexEntries(
  kind: LibraryKind,
  entry: { name: string },
  scope: LibraryScope | 'srd',
): Promise<MenuEntry[]> {
  if (!hasCardKind(kind) || !useCampaign.getState().fs?.writable) return [];
  const files = await cardIndexFiles();
  const label = 'Add to card index';
  if (files.length === 0) return [{ label, icon: 'cards', disabled: true, onSelect: () => undefined }];
  if (files.length > MAX_SUBMENU)
    return [
      {
        label: `${label}…`,
        icon: 'cards',
        onSelect: () =>
          void pickCardIndex(files).then((file) => {
            if (file) return addTo(file, kind, entry, scope);
          }),
      },
    ];
  return [
    {
      label,
      icon: 'cards',
      submenu: files.map((file) => ({
        label: file,
        icon: 'cards' as const,
        onSelect: () => void addTo(file, kind, entry, scope),
      })),
    },
  ];
}
