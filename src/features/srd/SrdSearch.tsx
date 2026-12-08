import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { Feature } from '../../types/statSheet';
import type { LibraryKind } from '../library/libraryPicker';
import type { LibrarySpell } from '../library/spellLibrary';
import {
  FEATURE_CATEGORIES,
  CC_BY_URL,
  SRD_SOURCES,
  SRD_EDITIONS,
  describeDoc,
  displayName,
  getDetail,
  listCategory,
  searchRefs,
  srdLabel,
  toFeature,
  toSpell,
  unavailableReason,
  type SrdCategory,
  type SrdDoc,
  type SrdRef,
} from './srdApi';
import { useSrdPrefs } from './srdPrefs';

/** How many results are shown (and their details loaded) at a time. */
const PAGE = 20;

export type SrdEntry = { kind: 'features'; entry: Feature } | { kind: 'spells'; entry: LibrarySpell };

const LOADING = { status: 'loading' } as const;

type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; refs: SrdRef[] };

/**
 * Searches the D&D 5e SRD API for feats, class features, eldritch invocations or spells. Clicking a result
 * shows its text; `actions` renders the buttons that save or add it. See docs/ui/SRD Import.md
 */
export function SrdSearch({ kind, actions }: { kind: LibraryKind; actions: (item: SrdEntry) => ReactNode }) {
  const edition = useSrdPrefs((s) => s.edition);
  const setEdition = useSrdPrefs((s) => s.setEdition);
  const [featureCategory, setFeatureCategory] = useState<SrdCategory>('feats');
  const category: SrdCategory = kind === 'spells' ? 'spells' : featureCategory;
  const [query, setQuery] = useState('');
  const [retry, setRetry] = useState(0);
  // The loaded list belongs to one edition, category and attempt; anything else is still loading.
  const listKey = `${edition}/${category}/${retry}`;
  const [loaded, setLoaded] = useState<{ key: string; list: ListState } | null>(null);
  const list: ListState = loaded?.key === listKey ? loaded.list : LOADING;
  const [shown, setShown] = useState(PAGE);
  const [docs, setDocs] = useState<Record<string, SrdDoc | 'error'>>({});
  const [open, setOpen] = useState<string | null>(null);
  const unavailable = unavailableReason(edition, category);

  useEffect(() => {
    if (unavailable) return;
    let current = true;
    listCategory(edition, category).then(
      (refs) => current && setLoaded({ key: listKey, list: { status: 'ready', refs } }),
      (e: Error) => current && setLoaded({ key: listKey, list: { status: 'error', message: e.message } }),
    );
    return () => {
      current = false;
    };
  }, [edition, category, unavailable, listKey]);

  const matches = useMemo(() => (list.status === 'ready' ? searchRefs(list.refs, query) : []), [list, query]);
  const visible = matches.slice(0, shown);

  // Load the details of the visible results, for the line under each name (answers are cached).
  useEffect(() => {
    let current = true;
    for (const ref of visible) {
      if (docs[ref.url]) continue;
      getDetail(ref).then(
        (doc) => current && setDocs((d) => ({ ...d, [ref.url]: doc })),
        () => current && setDocs((d) => ({ ...d, [ref.url]: 'error' })),
      );
    }
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `docs` only tells which details are loaded
  }, [visible.map((r) => r.url).join('\n')]);

  function convert(doc: SrdDoc): SrdEntry {
    return kind === 'spells'
      ? { kind, entry: toSpell(edition, doc) }
      : { kind, entry: toFeature(edition, category, doc) };
  }

  return (
    <div className="srd-search">
      <div className="srd-search__filters">
        <select
          className="text-input"
          aria-label="Rules edition"
          value={edition}
          onChange={(e) => {
            setEdition(e.target.value as typeof edition);
            setShown(PAGE);
            setOpen(null);
          }}
        >
          {SRD_EDITIONS.map((e) => (
            <option key={e.value} value={e.value}>
              {e.label}
            </option>
          ))}
        </select>
        {kind === 'features' && (
          <select
            className="text-input"
            aria-label="Category"
            value={featureCategory}
            onChange={(e) => {
              setFeatureCategory(e.target.value as SrdCategory);
              setShown(PAGE);
              setOpen(null);
            }}
          >
            {FEATURE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        )}
      </div>
      <input
        className="text-input feature-library__search"
        type="search"
        aria-label="Search the SRD"
        placeholder={kind === 'spells' ? 'Search SRD spells…' : 'Search the SRD…'}
        value={query}
        autoFocus
        onChange={(e) => {
          setQuery(e.target.value);
          setShown(PAGE);
        }}
      />
      {unavailable ? (
        <p className="text-muted feature-library__none">{unavailable}</p>
      ) : list.status === 'loading' ? (
        <p className="text-muted feature-library__none" role="status">
          Loading from dnd5eapi.co…
        </p>
      ) : list.status === 'error' ? (
        <div className="feature-library__error" role="alert">
          <span>Could not reach the SRD API ({list.message}). Check the internet connection.</span>
          <button type="button" className="text-button" onClick={() => setRetry((n) => n + 1)}>
            <Icon name="refresh" size={14} />
            Try again
          </button>
        </div>
      ) : matches.length === 0 ? (
        <p className="text-muted feature-library__none">No matches</p>
      ) : (
        <ul className="srd-search__results" aria-label="SRD results">
          {visible.map((ref) => {
            const doc = docs[ref.url];
            const loaded = doc && doc !== 'error' ? doc : null;
            const item = loaded ? convert(loaded) : null;
            const expanded = open === ref.url;
            return (
              <li key={ref.url} className="srd-search__item">
                <button
                  type="button"
                  className="feature-library__pick"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : ref.url)}
                >
                  <span className="feature-library__name">
                    <strong>{displayName(ref.name)}</strong>
                    {loaded && <span className="text-muted"> · {describeDoc(edition, category, loaded)}</span>}
                  </span>
                  {item && !expanded && (
                    <span className="feature-library__description text-muted">{previewText(item)}</span>
                  )}
                  {doc === 'error' && <span className="text-muted">Could not load the details.</span>}
                </button>
                {expanded && item && (
                  <div className="srd-search__detail">
                    <p className="srd-search__text">{item.entry.description}</p>
                    <div className="srd-search__actions">{actions(item)}</div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {matches.length > shown && (
        <button type="button" className="text-button srd-search__more" onClick={() => setShown((n) => n + PAGE)}>
          Show more ({matches.length - shown} left)
        </button>
      )}
      <p className="text-muted srd-search__attribution">
        Data from the{' '}
        <a href="https://www.dnd5eapi.co" target="_blank" rel="noreferrer">
          D&amp;D 5e API
        </a>
        . Includes material from the{' '}
        <a href={SRD_SOURCES[edition]} target="_blank" rel="noreferrer">
          System Reference Document {srdLabel(edition).slice(4)}
        </a>{' '}
        by Wizards of the Coast LLC, licensed under{' '}
        <a href={CC_BY_URL} target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        .
      </p>
    </div>
  );
}

/** First lines of the text, without the casting details of a spell or the prerequisite (both in the line above). */
function previewText(item: SrdEntry): string {
  const lines = (item.entry.description ?? '').split('\n');
  const skip = item.kind === 'spells' || lines[0]?.startsWith('Prerequisite:') ? 1 : 0;
  return lines.slice(skip).join(' ');
}
