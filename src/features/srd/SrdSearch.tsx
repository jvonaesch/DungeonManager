import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { Feature } from '../../types/statSheet';
import type { LibrarySpell } from '../library/spellLibrary';
import {
  CC_BY_URL,
  EDITION_CHOICES,
  EQUIPMENT_CATEGORY_CHOICES,
  FEATURE_CATEGORY_CHOICES,
  SRD_EDITIONS,
  SRD_SOURCES,
  categoryLabel,
  describeDoc,
  displayName,
  getDetail,
  listHits,
  searchRefs,
  srdLabel,
  toFeature,
  toItem,
  toSpell,
  unavailableReason,
  type SrdCategoryChoice,
  type SrdDoc,
  type SrdEditionChoice,
  type SrdGroup,
  type SrdHit,
  type SrdItem,
} from './srdApi';
import { useSrdPrefs } from './srdPrefs';
import { toCreature, type SrdCreature } from './srdCreatures';

/** How many results are shown (and their details loaded) at a time. */
const PAGE = 20;

export type SrdEntry =
  | { kind: 'features'; entry: Feature }
  | { kind: 'spells'; entry: LibrarySpell }
  | { kind: 'equipment'; entry: SrdItem }
  | { kind: 'monsters'; entry: SrdCreature };

const CATEGORY_CHOICES: Partial<Record<SrdGroup, { value: SrdCategoryChoice; label: string }[]>> = {
  features: FEATURE_CATEGORY_CHOICES,
  equipment: EQUIPMENT_CATEGORY_CHOICES,
};

const PLACEHOLDERS: Record<SrdGroup, string> = {
  features: 'Search the SRD…',
  spells: 'Search SRD spells…',
  equipment: 'Search SRD equipment…',
  monsters: 'Search SRD creatures…',
};

const LOADING = { status: 'loading' } as const;

type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; refs: SrdHit[] };

/**
 * Searches the D&D 5e SRD API for feats, class features, eldritch invocations, spells, equipment, magic
 * items or creatures. Clicking a result shows its text; `actions` renders the buttons that save or add it.
 * See docs/ui/SRD Import.md
 */
export function SrdSearch({ kind, actions }: { kind: SrdGroup; actions: (item: SrdEntry) => ReactNode }) {
  const edition = useSrdPrefs((s) => s.edition);
  const setEdition = useSrdPrefs((s) => s.setEdition);
  const [chosenCategory, setChosenCategory] = useState<SrdCategoryChoice>('all');
  const categoryChoices = CATEGORY_CHOICES[kind];
  // Groups without a category choice (spells, creatures) have a single category: 'all' covers it.
  const category: SrdCategoryChoice = categoryChoices ? chosenCategory : 'all';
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
    listHits(edition, category, undefined, kind).then(
      (refs) => current && setLoaded({ key: listKey, list: { status: 'ready', refs } }),
      (e: Error) => current && setLoaded({ key: listKey, list: { status: 'error', message: e.message } }),
    );
    return () => {
      current = false;
    };
  }, [edition, category, unavailable, listKey, kind]);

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
    if (kind === 'spells') return { kind, entry: toSpell(hit.edition, doc) };
    if (kind === 'equipment') return { kind, entry: toItem(hit.edition, hit.category, doc) };
    if (kind === 'monsters') return { kind, entry: toCreature(hit.edition, doc) };
    return { kind, entry: toFeature(hit.edition, hit.category, doc) };
  }

  /** Where a result comes from, shown when the search spans several editions or categories. */
  function origin(hit: SrdHit): string[] {
    return [
      ...(edition === 'all' ? [srdLabel(hit.edition)] : []),
      ...(categoryChoices && category === 'all' ? [categoryLabel(hit.category)] : []),
    ];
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
        {categoryChoices && (
          <select
            className="text-input"
            aria-label="Category"
            value={chosenCategory}
            onChange={(e) => {
              setChosenCategory(e.target.value as SrdCategoryChoice);
              setShown(PAGE);
              setOpen(null);
            }}
          >
            {categoryChoices.map((c) => (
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
        placeholder={PLACEHOLDERS[kind]}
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

/**
 * First lines of the text, without the casting details of a spell, the kind line of an item or the
 * prerequisite (all in the line above).
 */
function previewText(item: SrdEntry): string {
  const lines = (item.entry.description ?? '').split('\n');
  const skip = item.kind !== 'features' || lines[0]?.startsWith('Prerequisite:') ? 1 : 0;
  return lines.slice(skip).join(' ');
}
