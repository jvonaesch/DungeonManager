import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { MenuEntry } from '../../app/menu/menuStore';
import { useFocusWhenOpen } from '../../app/dialogs/useFocusWhenOpen';
import { useLibrarySources } from '../sources/librarySources';
import { srdDragProps } from '../srd/srdDrag';
import type { SrdEntry } from '../srd/SrdSearch';
import type { SrdItem } from '../srd/srdApi';
import type { LibraryAbility, LibraryHit, LibrarySource, LibrarySourceKind } from '../../systems/types';
import { ABILITY_DRAG_TYPE } from './abilityDrag';
import type { EquipmentItem, Feature } from '../../types/statSheet';
import { SearchResultRow } from './SearchResultRow';

/** Results shown (and their text loaded) at a time, like the SRD search. */
const PAGE = 20;
const DELAY = 250;

type Entry = Feature | EquipmentItem | LibraryAbility;
/** Loaded entries by source, kind and key: a result is fetched once. */
const loaded = new Map<string, Promise<Entry>>();

function loadEntry(source: LibrarySource, kind: LibrarySourceKind, hit: LibraryHit): Promise<Entry> {
  const key = `${source.id}/${kind}/${hit.key}`;
  let entry = loaded.get(key);
  if (!entry) {
    entry = source.load(kind, hit);
    loaded.set(key, entry);
    entry.catch(() => loaded.delete(key));
  }
  return entry;
}

/** The text of an entry: a feature's description, an item's notes. */
const textOf = (kind: LibrarySourceKind, entry: Entry) =>
  kind === 'items' ? ((entry as EquipmentItem).notes ?? '') : ((entry as Feature | LibraryAbility).description ?? '');

/** Props that make an ability result draggable onto the abilities section of a sheet. */
function abilityDragProps(ability: Entry) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(ABILITY_DRAG_TYPE, JSON.stringify({ ability }));
      e.dataTransfer.effectAllowed = 'copy';
    },
  };
}

/**
 * A loaded entry as the SRD search holds it, so that a result is saved, picked, created and dragged exactly like an SRD
 * result (the library's SRD actions take it as it is).
 */
export function asSrdEntry(kind: LibrarySourceKind, entry: Entry): SrdEntry {
  return kind !== 'items'
    ? { kind: 'features', entry: entry as Feature }
    : {
        kind: 'equipment',
        entry: { quantity: 1, ...(entry as EquipmentItem), description: textOf(kind, entry) } as SrdItem,
      };
}

/** The label of the library's switch to this search, e.g. `Search Steel Compendium`. */
export function librarySourceLabel(sources: LibrarySource[]): string {
  return sources.length === 1 ? `Search ${sources[0].name}` : 'Search the sources';
}

/** The library sources of the open campaign that offer a kind (none for spells, stat sheets and tables). */
export function useLibrarySourcesOf(kind: string): LibrarySource[] {
  const sources = useLibrarySources(kind === 'items' ? 'items' : 'features');
  return kind === 'features' || kind === 'items' ? sources : [];
}

/**
 * The library's search of the sources of extensions (Draw Steel's Steel Compendium) for features and items: the
 * counterpart of the SRD search, with the same field, result rows, popup and actions. A result loads its text when it
 * is shown. See docs/concepts/Library Sources.md
 */
export function LibrarySourceSearch({
  kind,
  actions,
  menu,
  draggable = false,
}: {
  kind: LibrarySourceKind;
  /** The buttons of a result; abilities have none (they are only dragged). */
  actions?: (item: SrdEntry) => ReactNode;
  menu?: (item: SrdEntry) => MenuEntry[] | Promise<MenuEntry[]>;
  draggable?: boolean;
}) {
  const sources = useLibrarySources(kind);
  const [chosen, setChosen] = useState<string | null>(null);
  const source = sources.find((s) => s.id === chosen) ?? sources[0];
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useFocusWhenOpen(searchRef);
  if (!source) return null;
  return (
    <div className="srd-search">
      {sources.length > 1 && (
        <div className="srd-search__filters">
          <select
            className="text-input"
            aria-label="Source"
            value={source.id}
            onChange={(e) => setChosen(e.target.value)}
          >
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <input
        className="text-input feature-library__search"
        type="search"
        aria-label={`Search ${source.name}`}
        placeholder={`Search ${source.name} ${kind === 'features' ? 'features' : kind === 'abilities' ? 'abilities' : 'treasures'}…`}
        value={query}
        ref={searchRef}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => setQuery(e.target.value)}
      />
      <SourceResults
        key={`${source.id}/${kind}`}
        source={source}
        kind={kind}
        query={query.trim()}
        actions={actions}
        menu={menu}
        draggable={draggable}
      />
      {source.attribution && (
        <p className="text-muted srd-search__attribution">
          {source.attribution}
          {source.homepage && (
            <>
              {' '}
              <a href={source.homepage} target="_blank" rel="noreferrer">
                {source.name}
              </a>
            </>
          )}
        </p>
      )}
    </div>
  );
}

type Found = { key: string; hits: LibraryHit[]; error?: string; done: boolean };

function SourceResults({
  source,
  kind,
  query,
  actions,
  menu,
  draggable,
}: {
  source: LibrarySource;
  kind: LibrarySourceKind;
  query: string;
  actions?: (item: SrdEntry) => ReactNode;
  menu?: (item: SrdEntry) => MenuEntry[] | Promise<MenuEntry[]>;
  draggable: boolean;
}) {
  const [retry, setRetry] = useState(0);
  const key = `${query}\n${retry}`;
  const [found, setFound] = useState<Found>({ key: '', hits: [], done: false });
  const [entries, setEntries] = useState<Record<string, Entry | 'error'>>({});
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  // Results of an earlier search are not shown for the current one.
  const current = found.key === key ? found : { hits: [] as LibraryHit[], done: false, error: undefined };
  const visible = current.hits.slice(0, shown);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        Promise.resolve()
          .then(() => source.search(kind, query, controller.signal))
          .then(
            (hits) => !controller.signal.aborted && setFound({ key, hits, done: true }),
            (error: unknown) =>
              !controller.signal.aborted &&
              setFound({ key, hits: [], done: true, error: error instanceof Error ? error.message : String(error) }),
          );
      },
      query ? DELAY : 0,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [source, kind, query, key]);

  // The text of the visible results, for the preview under each name (loaded once per entry).
  useEffect(() => {
    let live = true;
    for (const hit of visible) {
      if (entries[hit.key]) continue;
      loadEntry(source, kind, hit).then(
        (entry) => live && setEntries((e) => ({ ...e, [hit.key]: entry })),
        () => live && setEntries((e) => ({ ...e, [hit.key]: 'error' })),
      );
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `entries` only tells which texts are loaded
  }, [source, kind, visible.map((h) => h.key).join('\n')]);

  return (
    <>
      {!current.done && (
        <p className="text-muted feature-library__none" role="status">
          Loading from {source.name}…
        </p>
      )}
      {current.error && (
        <div className="feature-library__error" role="alert">
          <span>
            Could not reach {source.name} ({current.error}). Check the internet connection.
          </span>
          <button type="button" className="text-button" onClick={() => setRetry((n) => n + 1)}>
            <Icon name="refresh" size={14} />
            Try again
          </button>
        </div>
      )}
      {current.done && !current.error && current.hits.length === 0 && (
        <p className="text-muted feature-library__none">No matches</p>
      )}
      {visible.length > 0 && (
        <ul className="srd-search__results" aria-label={`${source.name} results`}>
          {visible.map((hit) => {
            const entry = entries[hit.key];
            const ready = entry && entry !== 'error' ? entry : null;
            const item = ready && kind !== 'abilities' ? asSrdEntry(kind, ready) : null;
            const text = ready ? textOf(kind, ready) : undefined;
            return (
              <SearchResultRow
                key={hit.key}
                name={hit.name}
                line={[hit.summary ?? '']}
                preview={text}
                description={text}
                status={entry === 'error' ? { error: 'it did not load' } : ready ? undefined : 'loading'}
                expanded={open === hit.key && !!ready}
                onToggle={() => setOpen(open === hit.key ? null : hit.key)}
                actions={item && actions ? actions(item) : null}
                menu={item && menu ? () => menu(item) : undefined}
                dragProps={draggable && ready ? (item ? srdDragProps(item) : abilityDragProps(ready)) : undefined}
              />
            );
          })}
        </ul>
      )}
      {current.hits.length > shown && (
        <button type="button" className="text-button srd-search__more" onClick={() => setShown((n) => n + PAGE)}>
          Show more ({current.hits.length - shown} left)
        </button>
      )}
    </>
  );
}
