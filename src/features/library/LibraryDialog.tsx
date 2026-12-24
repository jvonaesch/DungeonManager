import { itemStats } from '../items/itemFields';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { StoreApi, UseBoundStore } from 'zustand';
import { Icon } from '../../icons/Icon';
import { useSmoothHeight } from '../../app/dialogs/useSmoothHeight';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { Segmented } from '../../app/controls/Segmented';
import { addToCardIndexEntries, hasCardKind } from './cardIndexMenu';
import { confirm } from '../../app/dialogs/confirmStore';
import { libraryDragProps } from './libraryDrag';
import { Popup } from '../../app/dialogs/Popup';
import { InlinePreview } from '../text/TextView';
import { useFocusWhenOpen } from '../../app/dialogs/useFocusWhenOpen';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { newItemFile } from '../../types/item';
import type { Feature, StatSheet } from '../../types/statSheet';
import { searchFiles, type FileHit } from './fileSearch';
import { LibrarySourceSearch, librarySourceLabel, useLibrarySourcesOf } from './LibrarySourceSearch';
import { useLibrarySources } from '../sources/librarySources';
import { SrdSearch, type SrdEntry } from '../srd/SrdSearch';
import { useGameSystem, useSrdAvailable } from '../../systems/campaignSystem';
import { useCreatureSearch } from '../sources/openCreatureSearch';
import { CreatureSourceSearch } from '../sources/CreatureSourceDialog';
import { pickedItem } from '../srd/equipmentPicker';
import { closeLibrary, useLibraryPicker, type LibraryKind, type SheetOrigin } from './libraryPicker';
import { hasFeature, searchFeatures, useFeatureLibrary } from './featureLibrary';
import {
  hasSpell,
  searchSpells,
  SPELL_DETAIL_KEYS,
  SPELL_DETAIL_LABELS,
  spellLevelLabel,
  useSpellLibrary,
  type LibrarySpell,
} from './spellLibrary';
import { hasItem, searchItems, toLibraryItem, useItemLibrary, type LibraryItem } from './itemLibrary';
import { hasSheet, searchSheets, sheetSummary, useSheetLibrary } from './sheetLibrary';
import { hasTable, searchTables, tableSummary, useTableLibrary, type LibraryTable } from './tableLibrary';
import type { LibraryScope, LibraryState } from './libraryStore';
import { globalItemLink, libraryItemLink } from '../items/itemLinks';
import { MarkdownField } from '../text/MarkdownField';
import { TablesView } from '../tables/TablesView';
import type { Tables } from '../../types/tables';
import { EntryBody } from './LibraryEntryCard';
import { closeLibraryEditor, useLibraryEditor } from './libraryCardStore';
import '../../styles/library.css';

const close = closeLibrary;

/**
 * Writes a library entry or an SRD import as a new file of its type (an item file, a stat sheet) in the current folder
 * and opens it for editing; the library popup closes. The one way every library entry becomes a file.
 */
async function createFileFromEntry(
  kind: 'items' | 'sheets',
  entry: LibraryItem | StatSheet,
  /** The library the entry is from: an item file links to it. Absent for SRD results (no library entry to link to). */
  scope?: LibraryScope,
): Promise<void> {
  const campaignState = useCampaign.getState();
  const folder = campaignState.currentFolder();
  let path: string | null;
  if (kind === 'sheets') {
    path = await campaignState.createFileWith(folder, entry.name, entry as StatSheet);
  } else {
    const { name, notes, contents, ...rest } = entry as LibraryItem;
    path = await campaignState.createFileWith(folder, name, {
      ...newItemFile(name),
      notes,
      contents,
      ...itemStats(rest),
      ...(scope ? { link: scope === 'global' ? globalItemLink(name) : libraryItemLink(name) } : {}),
    });
  }
  if (path) {
    // The new file replaces the popup: it is selected in the sidebar and open for editing.
    close();
    useWorkspace.getState().openFile(path, { mode: 'edit' });
  }
}

/** The right-click menu of a library entry or SRD result: *Create file* (items, stat sheets) and *Add to card index*. */
async function libraryEntryMenu(kind: LibraryKind, entry: Entry, scope: LibraryScope | 'srd'): Promise<MenuEntry[]> {
  return [...fileEntries(kind, entry, scope), ...(await addToCardIndexEntries(kind, entry, scope))];
}

/** The *Create file* menu entry of a library entry, for the types that have a file of their own. */
function fileEntries(kind: LibraryKind, entry: Entry, scope: LibraryScope | 'srd'): MenuEntry[] {
  if (kind !== 'items' && kind !== 'sheets') return [];
  return [
    {
      label: kind === 'items' ? 'Create item file' : 'Create stat sheet file',
      icon: 'file-plus',
      onSelect: () =>
        void createFileFromEntry(kind, entry as LibraryItem | StatSheet, scope === 'srd' ? undefined : scope),
    },
  ];
}
const otherScope = (scope: LibraryScope): LibraryScope => (scope === 'global' ? 'campaign' : 'global');
const libraryName = (scope: LibraryScope) => (scope === 'global' ? 'global library' : 'campaign library');

type Entry = { name: string; description?: string; source?: string };

/** What differs between the kinds of entries. */
interface Adapter<T extends Entry> {
  useStore: UseBoundStore<StoreApi<LibraryState<T>>>;
  search: (list: readonly T[], query: string) => T[];
  has: (list: readonly T[], name: string) => boolean;
  noun: string;
  blank: T;
  /** Shown after the name, e.g. the source. */
  meta: (entry: T) => string;
  /** Entries can be written in the dialog (*New …*, source and description); otherwise only renamed. */
  editable: boolean;
  /** The SRD can be searched for this kind. */
  srd: boolean;
  /** Using a global entry copies it into the campaign library. */
  copiesOnUse: boolean;
  /** Shown in the pick dialog when both libraries are empty. */
  emptyHint: ReactNode;
  /** What keeps its own copy when an entry is deleted, e.g. `Stat sheets`. */
  usedBy: string;
  /** Second line of an entry in the list (default: its description). */
  preview?: (entry: T) => string;
}

const featureAdapter: Adapter<Feature> = {
  useStore: useFeatureLibrary,
  search: searchFeatures,
  has: hasFeature,
  noun: 'feature',
  blank: { name: '', description: '' },
  meta: (f) => f.source ?? '',
  editable: true,
  srd: true,
  copiesOnUse: true,
  usedBy: 'Stat sheets',
  emptyHint: (
    <>
      The library is empty. Find features with <em>Search the SRD</em>, save one from a stat sheet in edit mode with its
      bookmark button, or add one with the library button in the toolbar.
    </>
  ),
};

const spellAdapter: Adapter<LibrarySpell> = {
  useStore: useSpellLibrary,
  search: searchSpells,
  has: hasSpell,
  noun: 'spell',
  blank: { name: '', level: 1 },
  meta: (s) =>
    [spellLevelLabel(s.level), s.school, s.concentration && 'Concentration', s.source].filter(Boolean).join(' · '),
  editable: true,
  srd: true,
  copiesOnUse: false,
  usedBy: 'Stat sheets',
  emptyHint: (
    <>
      The library is empty. Find spells with <em>Search the SRD</em>, save one from a stat sheet in edit mode with its
      bookmark button, or add one with the library button in the toolbar.
    </>
  ),
};

const sheetAdapter: Adapter<StatSheet> = {
  useStore: useSheetLibrary,
  search: searchSheets,
  has: hasSheet,
  noun: 'stat sheet',
  blank: { name: '' } as StatSheet,
  meta: sheetSummary,
  editable: false,
  srd: true,
  copiesOnUse: false,
  usedBy: 'Stat sheets and initiatives',
  emptyHint: (
    <>
      The library has no stat sheets yet. Save one with the bookmark button next to the name of an open stat sheet, or
      find SRD creatures with <em>Search the SRD</em>.
    </>
  ),
};

const tableAdapter: Adapter<LibraryTable> = {
  useStore: useTableLibrary,
  search: searchTables,
  has: hasTable,
  noun: 'table',
  blank: { name: '', rows: [] },
  meta: tableSummary,
  editable: true,
  srd: false,
  copiesOnUse: false,
  usedBy: 'Random tables files',
  preview: (t) =>
    t.rows
      .map((r) => r.text.trim())
      .filter(Boolean)
      .join(' · '),
  emptyHint: (
    <>
      The library has no random tables yet. Save one with the bookmark button in the head of a table, or add one with
      the library button in the toolbar.
    </>
  ),
};

const itemAdapter: Adapter<LibraryItem> = {
  useStore: useItemLibrary,
  search: searchItems,
  has: hasItem,
  noun: 'item',
  blank: { name: '' },
  meta: (i) => (i.contents?.length ? 'Pack' : ''),
  editable: true,
  srd: true,
  copiesOnUse: false,
  usedBy: 'Item cards and stat sheets',
  preview: (i) => i.notes ?? '',
  emptyHint: (
    <>
      The library has no items yet. Save one with the bookmark button on an item card, or add one with the library
      button in the toolbar.
    </>
  ),
};

const adapters = {
  items: itemAdapter,
  features: featureAdapter,
  spells: spellAdapter,
  sheets: sheetAdapter,
  tables: tableAdapter,
} as unknown as Record<LibraryKind, Adapter<Entry>>;

/**
 * The library dialog, mounted once in App.tsx: picks a feature or spell for a stat sheet, or (from the
 * toolbar) edits the campaign and global libraries. Both can search the SRD. See docs/ui/Library.md
 */
export function LibraryDialog() {
  const state = useLibraryPicker();
  const open = state.mode !== null;
  const ref = useRef<HTMLDialogElement>(null);
  useSmoothHeight(ref);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="settings feature-library"
      aria-labelledby="feature-library-title"
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <header className="settings__header">
        <h2 id="feature-library-title">
          {state.mode === 'pick' ? (state.kind === 'sheets' ? state.title : 'Add from library') : 'Library'}
        </h2>
        <button type="button" className="icon-button" onClick={close} title="Close">
          <Icon name="close" label="Close library" />
        </button>
      </header>
      {/* Mounted only while open, so the search starts empty every time. */}
      {state.mode === 'pick' && (
        <LibraryContent
          fixedKind={state.kind}
          first={state.kind === 'sheets' || state.kind === 'items' ? state.first : undefined}
          onPick={
            state.kind === 'sheets'
              ? // A stat sheet tells where it comes from (library, SRD, campaign file), so it can be linked or not.
                (
                  (pick) => (entry: Entry, _scope?: LibraryScope, origin?: SheetOrigin) =>
                    pick(entry as StatSheet, origin ?? { from: 'library' })
                )(state.onPick)
              : (state.onPick as (entry: Entry, scope?: LibraryScope) => void)
          }
        />
      )}
      {state.mode === 'manage' && <LibraryContent />}
    </dialog>
  );
}

/**
 * The library's edit popup for one entry, opened by the name of a feature, item or spell that is linked to the library
 * (`editLibraryEntry()`): the same popup, size and buttons as editing the entry in the library dialog. Mounted once in
 * App.tsx. See docs/ui/Library Links.md#The name is a link
 */
export function LibraryEntryEditor() {
  const target = useLibraryEditor((s) => s.target);
  const adapter = target ? adapters[target.kind] : undefined;
  // Subscribed unconditionally (hooks), the right store is read below.
  useFeatureLibrary();
  useSpellLibrary();
  useItemLibrary();
  useSheetLibrary();
  useTableLibrary();
  if (!target || !adapter) return null;
  const state = adapter.useStore.getState();
  const list = target.scope === 'global' ? state.global : state.campaign;
  const entry = list.find((e) => e.name.toLowerCase() === target.name.toLowerCase());
  if (!entry) return null;
  return (
    <EntryEditor
      key={`${target.kind}:${target.scope}:${entry.name}`}
      adapter={adapter}
      scope={target.scope}
      entry={entry}
      oldName={entry.name}
      onDone={closeLibraryEditor}
      onSaved={(name) => target && useLibraryEditor.setState({ target: { ...target, name } })}
    />
  );
}

/**
 * Without `onPick` the dialog edits the libraries (features and spells); with it, clicking an entry picks
 * it. *Search the SRD* switches to the SRD search.
 */
export function LibraryContent({
  fixedKind,
  first,
  onPick,
  draggable = false,
}: {
  fixedKind?: LibraryKind;
  first?: LibraryScope;
  /** Entries can be dragged out of the list (the library tab). */
  draggable?: boolean;
  /** `origin` only for stat sheets picked outside the saved libraries (SRD, creature sources, campaign files). */
  onPick?: (entry: Entry, scope?: LibraryScope, origin?: SheetOrigin) => void;
}) {
  const [chosenKind, setKind] = useState<LibraryKind | 'abilities'>('features');
  const spellsOn = useGameSystem().mechanics.spells !== false;
  /**
   * The game system's abilities (Draw Steel's, from a library source) have a tab but no saved library: they are only
   * searched and dragged onto the abilities section, so not when picking.
   */
  const abilitySources = useLibrarySources('abilities');
  const abilityTab = !fixedKind && !onPick && abilitySources.length > 0;
  const showAbilities = abilityTab && chosenKind === 'abilities';
  const kind: LibraryKind =
    fixedKind ?? (chosenKind === 'abilities' || (chosenKind === 'spells' && !spellsOn) ? 'features' : chosenKind);
  const [chosenView, setView] = useState<'saved' | 'srd'>('saved');
  const adapter = adapters[kind];
  /** The SRD search belongs to the D&D 5e extension. */
  const srdOn = useSrdAvailable();
  /**
   * Extensions without the SRD (Draw Steel) bring creature sources instead: the stat sheets get the same switch, and
   * `srd` then shows the source search (Draw Steel's Steel Compendium).
   */
  const creatures = useCreatureSearch();
  const sourceSearch = kind === 'sheets' && !srdOn && creatures.available;
  /** Features and items of the extensions' library sources: the same switch, *Search Steel Compendium*. */
  const librarySources = useLibrarySourcesOf(kind);
  const librarySearch = !srdOn && librarySources.length > 0;
  const searchable = (adapter.srd && srdOn) || sourceSearch || librarySearch;
  const view = searchable ? chosenView : 'saved';
  const hasCampaign = useCampaign((s) => !!s.fs);
  const campaign = adapter.useStore((s) => s.campaign);
  const global = adapter.useStore((s) => s.global);
  const error = adapter.useStore((s) => s.error);
  const [savedTo, setSavedTo] = useState<Record<string, LibraryScope>>({});

  async function saveFromSrd(scope: LibraryScope, entry: Entry) {
    const list = scope === 'global' ? global : campaign;
    if (adapter.has(list, entry.name)) {
      const ok = await confirm({
        title: `Replace “${entry.name}” in the ${libraryName(scope)}?`,
        message: `The ${libraryName(scope)} already has a ${adapter.noun} with this name. It is replaced by the text of the search result.`,
        confirmLabel: 'Replace',
      });
      if (!ok) return;
    }
    if (await adapter.useStore.getState().save(scope, entry)) setSavedTo((s) => ({ ...s, [entry.name]: scope }));
  }

  async function pickFromSrd(entry: Entry) {
    if (adapter.noun === 'item') {
      // Items link to the global library directly, so an SRD item is used as it is: an unlinked copy.
      onPick?.(toLibraryItem(entry as LibraryItem));
      close();
      return;
    }
    const store = adapter.useStore.getState();
    // An SRD spell is in no library yet: it goes into the campaign library so that a link has something to point at.
    if (adapter.noun === 'spell' && hasCampaign && !adapter.has(store.campaign, entry.name))
      await store.save('campaign', entry);
    // Like a global entry: copied into the campaign library unless it has one with that name.
    onPick?.(await store.use('global', entry), 'campaign', { from: 'srd' });
    close();
  }

  /** Writes the SRD entry as a new file of the matching type in the current folder and opens it for editing. */
  async function createFileFromSrd(item: SrdEntry) {
    if (item.kind === 'monsters') await createFileFromEntry('sheets', item.entry.sheet);
    else if (item.kind === 'equipment') await createFileFromEntry('items', pickedItem(item.entry));
  }

  function srdActions(item: SrdEntry) {
    // SRD creatures are saved and picked as stat sheet templates.
    // Items go through `pickedItem`, like every other import of an SRD item: it keeps the prose in the notes.
    const entry: Entry =
      item.kind === 'monsters' ? item.entry.sheet : item.kind === 'equipment' ? pickedItem(item.entry) : item.entry;
    if (onPick)
      return (
        <button type="button" className="mana-button" onClick={() => void pickFromSrd(entry)}>
          <Icon name="plus" size={14} />
          {item.kind === 'monsters'
            ? 'Use this creature'
            : item.kind === 'equipment'
              ? 'Use this item'
              : 'Add to sheet'}
        </button>
      );
    const scopes: LibraryScope[] = hasCampaign ? ['global', 'campaign'] : ['global'];
    // Creatures and items have a file type of their own: with a campaign open, they can be created right away.
    const createLabel =
      hasCampaign && item.kind === 'monsters'
        ? 'Create stat sheet'
        : hasCampaign && item.kind === 'equipment'
          ? 'Create item'
          : null;
    const saves = scopes.map((scope) => {
      const done = savedTo[entry.name] === scope;
      const exists = adapter.has(scope === 'global' ? global : campaign, entry.name);
      return (
        <button key={scope} type="button" className="text-button" onClick={() => void saveFromSrd(scope, entry)}>
          <Icon name={done ? 'check' : scope === 'global' ? 'book' : 'bookmark'} size={14} />
          {done ? `Saved to ${libraryName(scope)}` : `${exists ? 'Update in' : 'Save to'} ${libraryName(scope)}`}
        </button>
      );
    });
    return (
      <>
        {createLabel && (
          <button type="button" className="mana-button" onClick={() => void createFileFromSrd(item)}>
            <Icon name="file-plus" size={14} />
            {createLabel}
          </button>
        )}
        {saves}
      </>
    );
  }

  return (
    <div className="feature-library__body">
      <div className="feature-library__views">
        {!fixedKind && (
          <Segmented
            label="Library type"
            value={showAbilities ? 'abilities' : kind}
            choices={[
              { value: 'features', label: 'Features' },
              ...(abilityTab ? [{ value: 'abilities' as const, label: 'Abilities' }] : []),
              ...(spellsOn ? [{ value: 'spells' as const, label: 'Spells' }] : []),
              { value: 'sheets', label: 'Stat sheets' },
              { value: 'tables', label: 'Random tables' },
              { value: 'items', label: 'Items' },
            ]}
            onChange={setKind}
          />
        )}
        {searchable && !showAbilities && (
          <Segmented
            label="Show"
            value={view}
            choices={[
              { value: 'saved', label: 'Saved' },
              {
                value: 'srd',
                label: sourceSearch
                  ? creatures.searchLabel
                  : librarySearch
                    ? librarySourceLabel(librarySources)
                    : 'Search the SRD',
              },
            ]}
            onChange={setView}
          />
        )}
      </div>
      {error && (
        <p className="feature-library__error" role="alert">
          {error}
        </p>
      )}
      {showAbilities ? (
        <LibrarySourceSearch key="abilities" kind="abilities" draggable={draggable} />
      ) : view === 'srd' && sourceSearch ? (
        onPick || hasCampaign ? (
          <CreatureSourceSearch
            draggable={draggable}
            request={
              onPick
                ? {
                    target: 'pick',
                    onPick: (sheet) => {
                      onPick(sheet, undefined, { from: 'srd' });
                      close();
                    },
                  }
                : { target: 'file', parent: useCampaign.getState().currentFolder() }
            }
          />
        ) : (
          <p className="feature-library__empty">Open a campaign to create stat sheets from the search.</p>
        )
      ) : view === 'srd' && librarySearch ? (
        <LibrarySourceSearch
          key={kind}
          kind={kind as 'features' | 'items'}
          actions={srdActions}
          menu={
            hasCampaign && !onPick
              ? (item) =>
                  libraryEntryMenu(
                    kind,
                    item.kind === 'equipment' ? pickedItem(item.entry) : (item.entry as Entry),
                    'srd',
                  )
              : undefined
          }
          draggable={draggable}
        />
      ) : view === 'srd' ? (
        <SrdSearch
          key={kind}
          kind={kind === 'sheets' ? 'monsters' : kind === 'items' ? 'equipment' : (kind as 'features' | 'spells')}
          actions={srdActions}
          menu={
            hasCampaign && !onPick
              ? (item) =>
                  libraryEntryMenu(
                    kind,
                    item.kind === 'monsters'
                      ? item.entry.sheet
                      : item.kind === 'equipment'
                        ? pickedItem(item.entry)
                        : (item.entry as Entry),
                    'srd',
                  )
              : undefined
          }
          draggable={draggable}
        />
      ) : (
        <SavedEntries key={kind} kind={kind} adapter={adapter} onPick={onPick} first={first} draggable={draggable} />
      )}
    </div>
  );
}

/**
 * *In campaign files*, below the two libraries: entries whose name matches the search, found lazily in the campaign's
 * item files, card indices and stat sheets (one file after the other while the list fills). Picking one uses a copy.
 * See docs/ui/Library.md#Files
 */
function FileResults({
  kind,
  query,
  onPick,
}: {
  kind: LibraryKind;
  query: string;
  /** `file`: the stat sheet file the entry is (not a card of a card index), so it can be linked. */
  onPick: (entry: Entry, file?: string) => void;
}) {
  const text = query.trim();
  const key = `${kind}\n${text}`;
  const [result, setResult] = useState<{ key: string; hits: FileHit[]; done: boolean }>({
    key: '',
    hits: [],
    done: false,
  });
  // Results of an earlier search are not shown for the current one.
  const current = result.key === key ? result : { hits: [] as FileHit[], done: false };
  const hits = current.hits;
  const searching = text.length >= 2 && !current.done;
  useEffect(() => {
    if (text.length < 2) return;
    let stop = false;
    // Wait for a pause in typing, so every keystroke does not start a new scan.
    const timer = setTimeout(() => {
      void searchFiles(
        kind,
        text,
        (found) => !stop && setResult({ key, hits: found, done: false }),
        () => stop,
      ).then(() => !stop && setResult((r) => ({ key, hits: r.key === key ? r.hits : [], done: true })));
    }, 250);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [kind, text, key]);
  if (text.length < 2) return null;
  return (
    <section className="feature-library__section" aria-label="In campaign files">
      <div className="feature-library__section-head">
        <h3>In campaign files</h3>
      </div>
      <p className="text-muted feature-library__hint">
        Item files, card indices and stat sheets of this campaign. Using one adds a copy.
      </p>
      {hits.length === 0 ? (
        <p className="text-muted feature-library__none" role="status">
          {searching ? 'Searching files…' : 'No matches'}
        </p>
      ) : (
        <ul>
          {hits.map((hit, i) => (
            <li key={`${hit.file}:${hit.card ?? i}`} className="feature-library__item">
              <button
                type="button"
                className="feature-library__pick"
                onClick={() => onPick(hit.entry as Entry, hit.origin === 'Stat sheet' ? hit.file : undefined)}
              >
                <span className="feature-library__name">
                  <strong>{hit.entry.name}</strong>
                  <span className="text-muted">
                    {' '}
                    · {hit.origin} {hit.file}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {searching && (
            <li className="text-muted feature-library__none" role="status">
              Searching files…
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

/** The saved entries of both libraries, with search; edit buttons in manage mode. */
function SavedEntries<T extends Entry>({
  kind,
  adapter,
  onPick,
  first,
  draggable,
}: {
  kind: LibraryKind;
  adapter: Adapter<T>;
  draggable: boolean;
  /** The library listed first (default: the global one, the top of the hierarchy). */
  first?: LibraryScope;
  onPick?: (entry: T, scope?: LibraryScope, origin?: SheetOrigin) => void;
}) {
  const campaign = adapter.useStore((s) => s.campaign);
  const global = adapter.useStore((s) => s.global);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const [query, setQuery] = useState('');
  // Entry being edited: its library and name (null name: a new entry).
  const [editing, setEditing] = useState<{ scope: LibraryScope; name: string | null } | null>(null);
  // Entry shown as a preview when picking: pressing it opens a popup with a button to use it.
  const [previewing, setPreviewing] = useState<{ scope: LibraryScope; entry: T } | null>(null);
  const manage = !onPick;
  const { noun } = adapter;
  const plural = `${noun}s`;

  async function pick(scope: LibraryScope, entry: T) {
    onPick?.(await adapter.useStore.getState().use(scope, entry), scope);
    close();
  }

  async function remove(scope: LibraryScope, entry: T) {
    const elsewhere =
      scope === 'global'
        ? 'It disappears from the global library for every campaign in this browser.'
        : 'It disappears from this campaign’s library file.';
    const ok = await confirm({
      title: `Delete “${entry.name}” from the ${libraryName(scope)}?`,
      message: `${elsewhere} This cannot be undone. ${adapter.usedBy} that already use it keep their own copy.`,
      confirmLabel: 'Delete for good',
      danger: true,
    });
    if (ok) await adapter.useStore.getState().remove(scope, entry.name);
  }

  async function copy(scope: LibraryScope, entry: T) {
    const target = otherScope(scope);
    const list = target === 'global' ? global : campaign;
    if (adapter.has(list, entry.name)) {
      const ok = await confirm({
        title: `Replace “${entry.name}” in the ${libraryName(target)}?`,
        message: `The ${libraryName(target)} already has a ${noun} with this name.`,
        confirmLabel: 'Replace',
      });
      if (!ok) return;
    }
    await adapter.useStore.getState().save(target, entry);
  }

  /** Saves a result of a library source to a library (the same as saving an SRD result). */
  const searchRef = useRef<HTMLInputElement>(null);
  useFocusWhenOpen(searchRef);

  // The global library is the top of the hierarchy, so it comes first.
  const sections: { scope: LibraryScope; title: string; hint: string; all: T[] }[] = [
    {
      scope: 'global',
      title: 'All campaigns',
      hint: manage
        ? 'The global library, kept in this browser and shared by all campaigns.'
        : adapter.copiesOnUse && hasCampaign
          ? 'The global library, kept in this browser. Using one copies it into the campaign library.'
          : 'The global library, kept in this browser and shared by all campaigns.',
      all: global,
    },
    ...(hasCampaign
      ? [{ scope: 'campaign' as const, title: 'This campaign', hint: 'Saved in the campaign folder.', all: campaign }]
      : []),
  ];
  if (first === 'campaign') sections.reverse();
  const empty = campaign.length === 0 && global.length === 0;

  return (
    <>
      <input
        className="text-input feature-library__search"
        type="search"
        autoComplete="off"
        aria-label={`Search ${plural}`}
        placeholder={`Search ${plural}…`}
        ref={searchRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {empty && !manage ? (
        <p className="text-muted feature-library__empty">{adapter.emptyHint}</p>
      ) : (
        sections.map((section) => {
          const entries = adapter.search(section.all, query);
          return (
            <section key={section.scope} className="feature-library__section" aria-label={section.title}>
              <div className="feature-library__section-head">
                <h3>{section.title}</h3>
                {manage && adapter.editable && (
                  <button
                    type="button"
                    className="text-button sheet__add"
                    onClick={() => setEditing({ scope: section.scope, name: null })}
                  >
                    <Icon name="plus" size={14} />
                    New {noun}
                  </button>
                )}
              </div>
              <p className="text-muted feature-library__hint">{section.hint}</p>
              {entries.length === 0 ? (
                <p className="text-muted feature-library__none">{query ? 'No matches' : 'Nothing saved yet'}</p>
              ) : (
                <ul>
                  {entries.map((entry) => {
                    const meta = adapter.meta(entry);
                    const preview = adapter.preview ? adapter.preview(entry) : entry.description;
                    return (
                      <li
                        key={entry.name}
                        className="feature-library__item"
                        {...(draggable ? libraryDragProps(kind, entry, section.scope) : {})}
                        onContextMenu={(e) => {
                          if (!manage || !hasCampaign || !hasCardKind(kind)) return;
                          e.preventDefault();
                          const at = { x: e.clientX, y: e.clientY };
                          void libraryEntryMenu(kind, entry, section.scope).then(
                            (entries) => entries.length && openMenu(at, entries, `${entry.name} options`),
                          );
                        }}
                      >
                        <button
                          type="button"
                          className="feature-library__pick"
                          title={
                            manage ? (adapter.editable ? `Edit ${entry.name}` : `Rename ${entry.name}`) : undefined
                          }
                          aria-haspopup="dialog"
                          onClick={() =>
                            manage
                              ? setEditing({ scope: section.scope, name: entry.name })
                              : setPreviewing({ scope: section.scope, entry })
                          }
                        >
                          <span className="feature-library__name">
                            <strong>{entry.name}</strong>
                            {meta && <span className="text-muted"> · {meta}</span>}
                          </span>
                          {preview && (
                            <span className="feature-library__description text-muted">
                              <InlinePreview text={preview} />
                            </span>
                          )}
                        </button>
                        <span className="feature-library__actions">
                          {manage && (hasCampaign || section.scope === 'campaign') && (
                            <button
                              type="button"
                              className="icon-button icon-button--small"
                              title={`Copy ${entry.name} to the ${libraryName(otherScope(section.scope))}`}
                              onClick={() => void copy(section.scope, entry)}
                            >
                              <Icon
                                name={section.scope === 'global' ? 'bookmark' : 'book'}
                                size={14}
                                label={`Copy ${entry.name} to the ${libraryName(otherScope(section.scope))}`}
                              />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-button icon-button--small"
                            title={`Delete ${entry.name} from the library`}
                            onClick={() => void remove(section.scope, entry)}
                          >
                            <Icon name="trash" size={14} label={`Delete ${entry.name} from the library`} />
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })
      )}
      {onPick && hasCampaign && kind !== 'tables' && (
        <FileResults
          kind={kind}
          query={query}
          onPick={(entry, file) => {
            onPick(entry as T, undefined, file ? { from: 'file', path: file } : undefined);
            close();
          }}
        />
      )}
      {editing &&
        (() => {
          const list = editing.scope === 'global' ? global : campaign;
          const entry = editing.name === null ? adapter.blank : list.find((e) => e.name === editing.name);
          return (
            entry && (
              <EntryEditor
                adapter={adapter}
                scope={editing.scope}
                entry={entry}
                oldName={editing.name}
                onDone={() => setEditing(null)}
                onSaved={(name) => setEditing((e) => e && { ...e, name })}
              />
            )
          );
        })()}
      {previewing && (
        <Popup
          open
          titleIcon="book"
          title={previewing.entry.name}
          titleNote={libraryName(previewing.scope)}
          onClose={() => setPreviewing(null)}
          footer={
            <>
              <button type="button" className="text-button" onClick={() => setPreviewing(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="mana-button"
                onClick={() => void pick(previewing.scope, previewing.entry)}
              >
                <Icon name="plus" size={14} />
                Use this {adapter.noun}
              </button>
            </>
          }
        >
          <div className="library-card" data-kind={kind}>
            <EntryBody kind={kind} entry={previewing.entry} />
          </div>
        </Popup>
      )}
    </>
  );
}

/**
 * Inline form to edit or create a library entry; spells also have a level and damage dice, random tables the card of the tables view
 * (rows, dice). Stat sheets can only be renamed here (they are changed on a sheet and saved again).
 */
function EntryEditor<T extends Entry>({
  adapter,
  scope,
  entry,
  oldName,
  onDone,
  onSaved,
}: {
  adapter: Adapter<T>;
  scope: LibraryScope;
  entry: T;
  oldName: string | null;
  onDone: () => void;
  /** Called after a save with the name the entry has in the library now (it may have been renamed). */
  onSaved: (name: string) => void;
}) {
  const formId = useId();
  const [draft, setDraft] = useState(entry);
  // The entry as last saved (shown in view mode) and its name in the library; saving keeps the popup open in view mode.
  const [shown, setShown] = useState(entry);
  const [savedName, setSavedName] = useState(oldName);
  // An existing entry opens to be read, with an Edit button; a new one opens straight in the form.
  const [editing, setEditing] = useState(oldName === null);
  const error = adapter.useStore((st) => st.error);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const what = savedName ?? `new ${adapter.noun}`;
  const spell = adapter.noun === 'spell' ? (draft as unknown as LibrarySpell) : null;
  const table = adapter.noun === 'table';
  const item = adapter.noun === 'item';
  // A random table is edited as the card of the tables view: a file holding just this table, with ids for the rows.
  const [tableFile, setTableFile] = useState<Tables>(() => {
    const t = table ? (entry as unknown as LibraryTable) : null;
    return {
      type: 'tables',
      version: 1,
      name: '',
      tables: [
        {
          id: 't',
          name: t?.name ?? '',
          ...(t?.dice ? { dice: t.dice } : {}),
          ...(t?.dice && t.outOfRange ? { outOfRange: t.outOfRange } : {}),
          rows: (t?.rows ?? []).map((r, i) => ({ id: `r${i}`, text: r.text })),
        },
      ],
    };
  });

  async function save() {
    const store = adapter.useStore.getState();
    const list = scope === 'global' ? store.global : store.campaign;
    const name = table ? tableFile.tables[0].name : draft.name;
    if (savedName === null && adapter.has(list, name)) {
      adapter.useStore.setState({
        error: `The library already has a ${adapter.noun} called “${name.trim()}”.`,
      });
      return;
    }
    const next = table ? (tableEntry(tableFile) as unknown as T) : draft;
    const ok = savedName === null ? await store.save(scope, next) : await store.update(scope, savedName, next);
    if (ok) {
      setShown(next);
      setSavedName(next.name);
      setEditing(false);
      onSaved(next.name);
    }
  }

  const kind = (adapter.noun === 'stat sheet' ? 'sheets' : `${adapter.noun}s`) as LibraryKind;
  if (!editing) {
    return (
      <Popup
        open
        titleIcon="book"
        title={shown.name}
        titleNote={libraryName(scope)}
        onClose={onDone}
        fit={table}
        footer={
          <>
            <button key="close" type="button" className="text-button" onClick={onDone}>
              Close
            </button>
            {hasCampaign && (kind === 'items' || kind === 'sheets') && (
              <button
                key="file"
                type="button"
                className="text-button"
                onClick={() => void createFileFromEntry(kind, shown as unknown as LibraryItem | StatSheet, scope)}
              >
                <Icon name="file-plus" size={14} />
                {kind === 'items' ? 'Create item file' : 'Create stat sheet file'}
              </button>
            )}
            <button key="edit" type="button" className="mana-button" onClick={() => setEditing(true)}>
              <Icon name="pencil" size={14} />
              {adapter.editable ? 'Edit' : 'Rename'}
            </button>
          </>
        }
      >
        <div className="library-card" data-kind={kind}>
          <EntryBody kind={kind} entry={shown} />
        </div>
      </Popup>
    );
  }

  return (
    <Popup
      open
      titleIcon="book"
      title={savedName ?? `New ${adapter.noun}`}
      onClose={onDone}
      fit={table}
      titleField={
        table
          ? undefined
          : {
              value: draft.name,
              onChange: (name) => setDraft((d) => ({ ...d, name })),
              label: `${adapter.noun[0].toUpperCase()}${adapter.noun.slice(1)} name`,
              placeholder: `Name of the ${adapter.noun}`,
            }
      }
      footer={
        <>
          <button key="cancel" type="button" className="text-button" onClick={onDone}>
            Cancel
          </button>
          <button key="save" type="submit" form={formId} className="mana-button">
            <Icon name="check" size={14} />
            {savedName === null ? `Create ${adapter.noun}` : 'Save'}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="feature-library__editor"
        aria-label={`Edit ${what}`}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {error && (
          <p className="feature-library__error" role="alert">
            {error}
          </p>
        )}
        {adapter.editable && !table && !item && (
          <div className="feature-library__source">
            <span className="text-muted" aria-hidden="true">
              Source
            </span>
            <input
              className="text-input"
              autoComplete="off"
              aria-label="Source"
              placeholder="Source"
              value={draft.source ?? ''}
              onChange={(e) => setDraft({ ...draft, source: e.target.value || undefined })}
            />
          </div>
        )}
        {spell && (
          <div className="feature-library__editor-row">
            <select
              className="text-input"
              aria-label="Spell level"
              value={spell.level}
              onChange={(e) => setDraft({ ...draft, level: Number(e.target.value) })}
            >
              {Array.from({ length: 10 }, (_, level) => (
                <option key={level} value={level}>
                  {spellLevelLabel(level)}
                </option>
              ))}
            </select>
            <input
              className="text-input"
              autoComplete="off"
              aria-label="Damage or healing dice"
              placeholder="Dice, e.g. 8d6"
              value={spell.damage ?? ''}
              onChange={(e) => setDraft({ ...draft, damage: e.target.value || undefined })}
            />
          </div>
        )}
        {spell && (
          <div className="feature-library__editor-row feature-library__editor-row--wrap">
            {SPELL_DETAIL_KEYS.map((key) => (
              <input
                key={key}
                className="text-input"
                autoComplete="off"
                aria-label={SPELL_DETAIL_LABELS[key]}
                placeholder={SPELL_DETAIL_LABELS[key]}
                value={spell[key] ?? ''}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value || undefined })}
              />
            ))}
            <label className="sheet__inline">
              <input
                type="checkbox"
                checked={!!spell.concentration}
                onChange={(e) => setDraft({ ...draft, concentration: e.target.checked || undefined })}
              />
              Concentration
            </label>
          </div>
        )}
        {table && (
          <TablesView path="" tables={tableFile} mode="edit" writable bare onChange={(next) => setTableFile(next)} />
        )}
        {item && (
          <MarkdownField
            label="Notes"
            placeholder="Notes (markdown)"
            value={(draft as unknown as LibraryItem).notes ?? ''}
            editable
            compact
            onChange={(notes) => setDraft((d) => ({ ...d, notes: notes || undefined }))}
          />
        )}
        {adapter.editable && !table && !item && (
          <MarkdownField
            label="Description"
            placeholder="Description (markdown)"
            value={draft.description ?? ''}
            editable
            onChange={(description) => setDraft((d) => ({ ...d, description }))}
          />
        )}
      </form>
    </Popup>
  );
}

/** The library entry for the table of a one-table file: empty rows dropped, texts trimmed. */
function tableEntry(file: Tables): LibraryTable {
  const t = file.tables[0];
  return {
    name: t.name,
    ...(t.dice ? { dice: t.dice } : {}),
    ...(t.dice && t.outOfRange ? { outOfRange: t.outOfRange } : {}),
    rows: t.rows.map((r) => ({ text: r.text.trim() })).filter((r) => r.text),
  };
}
