import { useEffect, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { InlinePreview } from '../text/TextView';
import { useLibrarySources } from '../sources/librarySources';
import { srdDragProps } from '../srd/srdDrag';
import type { SrdEntry } from '../srd/SrdSearch';
import type { SrdItem } from '../srd/srdApi';
import type { LibraryHit, LibrarySource, LibrarySourceKind } from '../../systems/types';
import type { EquipmentItem, Feature } from '../../types/statSheet';
import type { LibraryScope } from './libraryStore';

/** Results shown (and loaded) per source. */
const SHOWN = 20;
const MIN_QUERY = 2;
const DELAY = 250;

type Entry = Feature | EquipmentItem;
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

/** The text a result shows under its name. */
const textOf = (kind: LibrarySourceKind, entry: Entry) =>
  kind === 'features' ? (entry as Feature).description : ((entry as EquipmentItem).notes ?? '');

/** A loaded entry as the SRD search holds it, so that a result drags exactly like an SRD result. */
export function asSrdEntry(kind: LibrarySourceKind, entry: Entry): SrdEntry {
  return kind === 'features'
    ? { kind: 'features', entry: entry as Feature }
    : {
        kind: 'equipment',
        entry: { quantity: 1, ...(entry as EquipmentItem), description: textOf(kind, entry) } as SrdItem,
      };
}

/**
 * The sections of the library's feature and item lists that come from extensions (Steel Compendium): one per library
 * source, below the global and campaign libraries and searched by the same field (two letters or more). A result
 * loads its text, is dragged like an SRD result when `draggable`, is used as an unlinked copy when picking, and is
 * saved to a library with the buttons when managing. See docs/concepts/Library Sources.md
 */
export function LibrarySourceResults({
  kind,
  query,
  draggable,
  onPick,
  onSave,
}: {
  kind: LibrarySourceKind;
  query: string;
  draggable: boolean;
  /** Picking: the chosen entry, as a copy. */
  onPick?: (entry: Entry) => void;
  /** Managing: saves the entry to a library; absent when the libraries cannot be written. */
  onSave?: (scope: LibraryScope, entry: Entry) => void;
}) {
  const sources = useLibrarySources(kind);
  const text = query.trim();
  return (
    <>
      {sources.map((source) =>
        text.length < MIN_QUERY ? (
          <section key={source.id} className="feature-library__section" aria-label={source.name}>
            <div className="feature-library__section-head">
              <h3>{source.name}</h3>
            </div>
            <p className="text-muted feature-library__hint">
              Type at least {MIN_QUERY} letters in the search field to find{' '}
              {kind === 'features' ? 'features, abilities and perks' : 'treasures'} here.
            </p>
          </section>
        ) : (
          <SourceSection
            key={source.id}
            source={source}
            kind={kind}
            query={text}
            draggable={draggable}
            onPick={onPick}
            onSave={onSave}
          />
        ),
      )}
    </>
  );
}

function SourceSection({
  source,
  kind,
  query,
  draggable,
  onPick,
  onSave,
}: {
  source: LibrarySource;
  kind: LibrarySourceKind;
  query: string;
  draggable: boolean;
  onPick?: (entry: Entry) => void;
  onSave?: (scope: LibraryScope, entry: Entry) => void;
}) {
  const key = `${source.id}/${kind}/${query}`;
  type Found = { key: string; hits: LibraryHit[]; error?: string; done: boolean };
  const [found, setFound] = useState<Found>({ key: '', hits: [], done: false });
  const [entries, setEntries] = useState<Record<string, Entry | 'error'>>({});
  const current = found.key === key ? found : { hits: [] as LibraryHit[], done: false, error: undefined };

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      source.search(kind, query, controller.signal).then(
        (hits) => {
          if (controller.signal.aborted) return;
          setFound({ key, hits: hits.slice(0, SHOWN), done: true });
          for (const hit of hits.slice(0, SHOWN))
            loadEntry(source, kind, hit).then(
              (entry) => !controller.signal.aborted && setEntries((e) => ({ ...e, [hit.key]: entry })),
              () => !controller.signal.aborted && setEntries((e) => ({ ...e, [hit.key]: 'error' })),
            );
        },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          setFound({ key, hits: [], done: true, error: error instanceof Error ? error.message : String(error) });
        },
      );
    }, DELAY);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [source, kind, query, key]);

  const loadAnd = (hit: LibraryHit, apply: (entry: Entry) => void) => {
    const own = entries[hit.key];
    if (own && own !== 'error') return apply(own);
    void loadEntry(source, kind, hit).then(apply, () => undefined);
  };

  const noun = kind === 'features' ? 'features' : 'items';
  return (
    <section className="feature-library__section" aria-label={source.name}>
      <div className="feature-library__section-head">
        <h3>{source.name}</h3>
      </div>
      <p className="text-muted feature-library__hint">
        {onPick ? `Using one adds a copy.` : `Matching ${noun}, shown as you type.`}
        {draggable ? ' Drag one to a card index, stat sheet or file.' : ''}
      </p>
      {current.error ? (
        <p className="feature-library__error" role="alert">
          {current.error}
        </p>
      ) : current.hits.length === 0 ? (
        <p className="text-muted feature-library__none" role="status">
          {current.done ? 'No matches' : `Searching the ${source.name}…`}
        </p>
      ) : (
        <ul>
          {current.hits.map((hit) => {
            const entry = entries[hit.key];
            const ready = entry && entry !== 'error' ? entry : undefined;
            const preview = ready ? textOf(kind, ready) : '';
            return (
              <li
                key={hit.key}
                className="feature-library__item"
                {...(draggable && ready ? srdDragProps(asSrdEntry(kind, ready)) : {})}
              >
                <button
                  type="button"
                  className="feature-library__pick"
                  disabled={!onPick}
                  onClick={() => onPick && loadAnd(hit, onPick)}
                >
                  <span className="feature-library__name">
                    <strong>{hit.name}</strong>
                    {hit.summary && <span className="text-muted"> · {hit.summary}</span>}
                  </span>
                  <span className="feature-library__description text-muted">
                    {entry === 'error' ? (
                      'Could not be loaded'
                    ) : preview ? (
                      <InlinePreview text={preview} />
                    ) : (
                      'Loading…'
                    )}
                  </span>
                </button>
                {!onPick && onSave && ready && (
                  <span className="feature-library__actions">
                    {(['global', 'campaign'] as const).map((scope) => (
                      <button
                        key={scope}
                        type="button"
                        className="icon-button icon-button--small"
                        title={`Save ${hit.name} to the ${scope === 'global' ? 'global' : 'campaign'} library`}
                        onClick={() => onSave(scope, ready)}
                      >
                        <Icon
                          name={scope === 'global' ? 'book' : 'bookmark'}
                          size={14}
                          label={`Save ${hit.name} to the ${scope === 'global' ? 'global' : 'campaign'} library`}
                        />
                      </button>
                    ))}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {source.attribution && <p className="text-muted feature-library__hint">{source.attribution}</p>}
    </section>
  );
}
