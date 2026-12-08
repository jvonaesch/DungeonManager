import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { Feature } from '../../types/statSheet';
import type { LibraryKind } from '../library/libraryPicker';
import type { LibrarySpell } from '../library/spellLibrary';
import {
  CC_BY_URL,
  EDITION_CHOICES,
  FEATURE_CATEGORIES,
  FEATURE_CATEGORY_CHOICES,
  SRD_EDITIONS,
  SRD_SOURCES,
  describeDoc,
  displayName,
  getDetail,
  listHits,
  searchRefs,
  srdLabel,
  toFeature,
  toSpell,
  unavailableReason,
  type SrdCategoryChoice,
  type SrdDoc,
  type SrdEditionChoice,
  type SrdHit,
} from './srdApi';
import { useSrdPrefs } from './srdPrefs';

/** How many results are shown (and their details loaded) at a time. */
const PAGE = 20;

export type SrdEntry = { kind: 'features'; entry: Feature } | { kind: 'spells'; entry: LibrarySpell };

const LOADING = { status: 'loading' } as const;

type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; refs: SrdHit[] };

const categoryLabel = (hit: SrdHit) => FEATURE_CATEGORIES.find((c) => c.value === hit.category)?.label ?? '';

/**
 * Searches the D&D 5e SRD API for feats, class features, eldritch invocations or spells. Clicking a result
 * shows its text; `actions` renders the buttons that save or add it. See docs/ui/SRD Import.md
 */
export function SrdSearch({ kind, actions }: { kind: LibraryKind; actions: (item: SrdEntry) => ReactNode }) {
  const edition = useSrdPrefs((s) => s.edition);
  const setEdition = useSrdPrefs((s) => s.setEdition);
  const [featureCategory, setFeatureCategory] = useState<SrdCategoryChoice>('all');
  const category: SrdCategoryChoice = kind === 'spells' ? 'spells' : featureCategory;
  const [query, setQuery] = useState('');
  const [retry, setRetry] = useState(0);
  // The loaded list belongs to one edition, category and attempt; anything else is still loading.
  const listKey = `${edition}/${category}/${retry}`;
  const [loaded, setLoaded] = useState<{ key: string; list: ListState } | null>(null);
  const list: ListState = loaded?.key === listKey ? loaded.list : LOADING;
  const [shown, setShown] = useState(PAGE);
  const [docs, setDocs] = useState<Record<string, SrdDoc | 'error'>>({});
  const [open, setOpen] = useState<string | null>(null);
  // Only a single edition and category can be unavailable; "all" simply leaves out what the API lacks.
  const unavailable = edition !== 'all' && category !== 'all' ? unavailableReason(edition, category) : null;

  useEffect(() => {
    if (unavailable) return;
    let current = true;
    listHits(edition, category).then(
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

  function convert(hit: SrdHit, doc: SrdDoc): SrdEntry {
    return kind === 'spells'
      ? { kind, entry: toSpell(hit.edition, doc) }
      : { kind, entry: toFeature(hit.edition, hit.category, doc) };
  }

  /** Where a result comes from, shown when the search spans several editions or categories. */
  function origin(hit: SrdHit): string[] {
    return [...(edition === 'all' ? [srdLabel(hit.edition)] : []), ...(category === 'all' ? [categoryLabel(hit)] : [])];
  }

  return (
    <div className="srd-search">
      <div className="srd-search__filters">
        <select
          className="text-input"
          aria-label="Rules edition"
          value={edition}
          onChange={(e) => {
            setEdition(e.target.value as SrdEditionChoice);
            setShown(PAGE);
            setOpen(null);
          }}
        >
          {EDITION_CHOICES.map((e) => (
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
              setFeatureCategory(e.target.value as SrdCategoryChoice);
              setShown(PAGE);
              setOpen(null);
            }}
          >
            {FEATURE_CATEGORY_CHOICES.map((c) => (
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
            const item = loaded ? convert(ref, loaded) : null;
            const line = [...origin(ref), ...(loaded ? [describeDoc(ref.edition, ref.category, loaded)] : [])]
              .filter(Boolean)
              .join(' · ');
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
                    {line && <span className="text-muted"> · {line}</span>}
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
        {(edition === 'all' ? SRD_EDITIONS.map((e) => e.value) : [edition]).map((e, i) => (
          <span key={e}>
            {i > 0 && ' and '}
            <a href={SRD_SOURCES[e]} target="_blank" rel="noreferrer">
              System Reference Document {srdLabel(e).slice(4)}
            </a>
          </span>
        ))}{' '}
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
