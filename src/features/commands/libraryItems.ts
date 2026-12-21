import { useCampaign } from '../campaign/campaignStore';
import { newItemFile } from '../../types/item';
import type { EquipmentItem, Feature } from '../../types/statSheet';
import { useUi } from '../../app/uiStore';
import { startCreate } from '../campaign/actions';
import { extensionActiveNow, useCampaignSystem } from '../../systems/campaignSystem';
import { itemStats } from '../items/itemFields';
import { toLibraryFeature, useFeatureLibrary } from '../library/featureLibrary';
import { openLibraryEntry } from '../library/libraryCardStore';
import { toLibraryItem, useItemLibrary } from '../library/itemLibrary';
import type { LibraryKind } from '../library/libraryPicker';
import { useSheetLibrary } from '../library/sheetLibrary';
import { useSpellLibrary } from '../library/spellLibrary';
import { useTableLibrary } from '../library/tableLibrary';
import type { LibraryScope } from '../library/libraryStore';
import { activeLibrarySources } from '../sources/librarySources';
import { activeSourcesNow, sourceOptionsNow } from '../sources/creatureSources';
import { getDetail, listHits, searchRefs, displayName, type SrdHit } from '../srd/srdApi';
import { toCreatureSheet, withSpellDocs } from '../srd/srdCreatures';
import type { StatSheet } from '../../types/statSheet';
import type { PaletteItem } from './modes';
import { fuzzyFilter } from './fuzzy';

/**
 * The `#` mode: library entries of the campaign and this browser (shown at once, a click opens the entry's card) and
 * what the searchable sources offer (found after a short wait): creatures of the SRD or of the game system's source,
 * and the features and items of library sources such as the Steel Compendium. A source result is turned into
 * something of the campaign: a new stat sheet or item file, or a feature in the campaign library.
 * See docs/ui/Command Palette.md#Library
 */
export const MAX_LIBRARY_RESULTS = 30;
/** The sources are searched from this many letters on. */
export const MIN_SOURCE_QUERY = 2;

const KINDS: {
  kind: LibraryKind;
  label: string;
  list: () => { campaign: { name: string }[]; global: { name: string }[] };
}[] = [
  { kind: 'features', label: 'Feature', list: () => useFeatureLibrary.getState() },
  { kind: 'spells', label: 'Spell', list: () => useSpellLibrary.getState() },
  { kind: 'sheets', label: 'Stat sheet', list: () => useSheetLibrary.getState() },
  { kind: 'items', label: 'Item', list: () => useItemLibrary.getState() },
  { kind: 'tables', label: 'Table', list: () => useTableLibrary.getState() },
];

/** Library entries whose name matches, campaign library before the global one. */
export function libraryItems(text: string): PaletteItem[] {
  const out: PaletteItem[] = [];
  for (const { kind, label, list } of KINDS) {
    const lists = list();
    for (const scope of ['campaign', 'global'] as LibraryScope[]) {
      for (const entry of fuzzyFilter(text, lists[scope], (e) => e.name))
        out.push({
          id: `library:${kind}:${scope}:${entry.name}`,
          title: entry.name,
          detail: `${label} · ${scope === 'campaign' ? 'campaign library' : 'global library'}`,
          icon: 'book',
          run: () => openLibraryEntry({ kind, scope, name: entry.name }),
        });
    }
  }
  return out.slice(0, MAX_LIBRARY_RESULTS);
}

/** Makes the sidebar visible, where the name of a new file is typed. */
function showSidebar(): void {
  const ui = useUi.getState();
  if (ui.phone) ui.setFilesOpen(true);
  else if (!ui.sidebarOpen) ui.toggleSidebar();
}

function newSheet(sheet: StatSheet): void {
  showSidebar();
  startCreate('statSheet', useCampaign.getState().currentFolder(), sheet);
}

async function srdCreatures(text: string, signal: AbortSignal): Promise<PaletteItem[]> {
  const hits = await listHits('all', 'all', undefined, 'monsters');
  if (signal.aborted) return [];
  return searchRefs(hits, text)
    .slice(0, 10)
    .map((hit: SrdHit): PaletteItem => ({
      id: `srd:${hit.edition}:${hit.index}`,
      title: displayName(hit.name),
      detail: `Creature · SRD ${hit.edition === '2014' ? '5.1' : '5.2'} · new stat sheet`,
      icon: 'user',
      run: async () => newSheet(toCreatureSheet(hit.edition, await withSpellDocs(await getDetail(hit)))),
    }));
}

async function sourceCreatures(text: string, signal: AbortSignal): Promise<PaletteItem[]> {
  const found = await Promise.all(
    activeSourcesNow().map(async (source) => {
      if (!source.search || !source.load) return [];
      const options = sourceOptionsNow(source);
      const hits = await source.search(text, options, signal);
      return hits.slice(0, 10).map((hit): PaletteItem => ({
        id: `source:${source.id}:${hit.key}`,
        title: hit.name,
        detail: `Creature · ${source.name}${hit.summary ? ` · ${hit.summary}` : ''} · new stat sheet`,
        icon: 'user',
        run: async () => newSheet(await source.load!(hit, options)),
      }));
    }),
  );
  return found.flat();
}

async function librarySourceEntries(text: string, signal: AbortSignal): Promise<PaletteItem[]> {
  const config = useCampaignSystem.getState().config;
  const found = await Promise.all(
    (['features', 'items'] as const).flatMap((kind) =>
      activeLibrarySources(config, kind).map(async (source) => {
        const hits = await source.search(kind, text, signal);
        return hits.slice(0, 10).map((hit): PaletteItem => ({
          id: `librarysource:${source.id}:${kind}:${hit.key}`,
          title: hit.name,
          detail:
            kind === 'items'
              ? `Item · ${source.name} · new item file`
              : `Feature · ${source.name} · saved to the campaign library`,
          icon: kind === 'items' ? 'chest' : 'book',
          run: async () => {
            const entry = await source.load(kind, hit);
            if (kind === 'items') {
              const item = toLibraryItem(entry as EquipmentItem);
              showSidebar();
              startCreate('item', useCampaign.getState().currentFolder(), {
                ...newItemFile(item.name),
                notes: item.notes,
                contents: item.contents,
                ...itemStats(item),
              });
            } else {
              const feature = toLibraryFeature(entry as Feature);
              if (await useFeatureLibrary.getState().save('campaign', feature))
                openLibraryEntry({ kind: 'features', scope: 'campaign', name: feature.name });
            }
          },
        }));
      }),
    ),
  );
  return found.flat();
}

/** What the sources offer for the text (several searches at once); a source that fails is left out. */
export async function sourceItems(text: string, signal: AbortSignal): Promise<PaletteItem[]> {
  if (text.length < MIN_SOURCE_QUERY) return [];
  const searches = [
    extensionActiveNow('dnd5e') ? srdCreatures(text, signal) : sourceCreatures(text, signal),
    librarySourceEntries(text, signal),
  ];
  const settled = await Promise.allSettled(searches);
  return settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}
