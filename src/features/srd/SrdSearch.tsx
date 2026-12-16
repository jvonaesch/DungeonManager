import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { InlinePreview } from '../text/TextView';
import { useFocusWhenOpen } from '../../app/dialogs/useFocusWhenOpen';
import { MarkdownField } from '../text/MarkdownField';
import { Icon } from '../../icons/Icon';
import type { Feature } from '../../types/statSheet';
import type { LibrarySpell } from '../library/spellLibrary';
import {
  CC_BY_URL,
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
  type SrdGroup,
  type SrdHit,
  type SrdItem,
} from './srdApi';
import { describeOpen5e, documentLabel, open5eFeature, open5eSpell, searchOpen5e, type Open5eHit } from './open5eApi';
import { useSrdPrefs } from './srdPrefs';
import {
  open5eCategories,
  SOURCE_CHOICES,
  sourceEdition,
  sourceOpen5e,
  srdCategoryOf,
  type SrdSource,
} from './srdSources';
import { describeOpen5eItem, open5eCreature, open5eCreatureKind, open5eItem } from './open5eContent';
import { toCreature, withSpellDocs, type SrdCreature } from './srdCreatures';
import { srdDragProps } from './srdDrag';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';

/** How many results are shown (and their details loaded) at a time. */
const PAGE = 20;
/** Open5e is searched on its server by name, once the query has this many letters and typing paused. */
export const OPEN5E_MIN_QUERY = 2;
const OPEN5E_DELAY = 300;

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
/** Touch screens: focusing the field by itself would raise the keyboard over the results. */

const NONE: ListState = { status: 'ready', refs: [] };

type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; refs: SrdHit[] };
type Open5eState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; hits: Open5eHit[] };

/**
 * Searches the D&D 5e SRD API for feats, class features, eldritch invocations, backgrounds, spells, equipment,
 * magic items or creatures, and Open5e for third-party feats, backgrounds and spells (A5e and others). Clicking
 * a result shows its text; `actions` renders the buttons that save or add it. See docs/ui/SRD Import.md
 */
export function SrdSearch({
  kind,
  actions,
  menu,
  draggable = false,
}: {
  kind: SrdGroup;
  actions: (item: SrdEntry) => ReactNode;
  /** Right-click menu of a loaded result. */
  menu?: (item: SrdEntry) => MenuEntry[] | Promise<MenuEntry[]>;
  /** Results can be dragged into card indexes (the library tab; a modal dialog covers every drop target). */
  draggable?: boolean;
}) {
  const source = useSrdPrefs((s) => s.source);
  const setSource = useSrdPrefs((s) => s.setSource);
  const [chosenCategory, setChosenCategory] = useState<SrdCategoryChoice>('all');
  const categoryChoices = CATEGORY_CHOICES[kind];
  // Groups without a category choice (spells, creatures) have a single category: 'all' covers it.
  const category: SrdCategoryChoice = categoryChoices ? chosenCategory : 'all';
  const edition = sourceEdition(source);
  const scope = sourceOpen5e(source);
  const open5eKinds = scope ? open5eCategories(kind, category) : [];
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const [retry, setRetry] = useState(0);
  // The loaded list belongs to one edition, category and attempt; anything else is still loading.
  const listKey = `${edition}/${category}/${retry}`;
  const [loaded, setLoaded] = useState<{ key: string; list: ListState } | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [docs, setDocs] = useState<Record<string, SrdDoc | 'error'>>({});
  const [open, setOpen] = useState<string | null>(null);
  // Only a single edition and category can be unavailable; "all" simply leaves out what the API lacks.
  const editionUnavailable =
    edition && edition !== 'all' && category !== 'all' ? unavailableReason(edition, category) : null;
  const searchesSrd = edition !== null && !editionUnavailable;
  const list: ListState = !searchesSrd ? NONE : loaded?.key === listKey ? loaded.list : LOADING;
  const unavailable =
    editionUnavailable ??
    (edition === null && !open5eKinds.length
      ? 'Open5e has no class features or eldritch invocations. Choose another category or source.'
      : null);

  useEffect(() => {
    if (!searchesSrd || edition === null) return;
    let current = true;
    listHits(edition, category, undefined, kind).then(
      (refs) => current && setLoaded({ key: listKey, list: { status: 'ready', refs } }),
      (e: Error) => current && setLoaded({ key: listKey, list: { status: 'error', message: e.message } }),
    );
    return () => {
      current = false;
    };
  }, [edition, category, searchesSrd, listKey, kind]);

  useFocusWhenOpen(searchRef);

  // Open5e: searched on the server once typing pauses.
  const open5eQuery = query.trim().length >= OPEN5E_MIN_QUERY && open5eKinds.length ? query.trim() : '';
  const [o5Retry, setO5Retry] = useState(0);
  const open5eKey = open5eQuery && `${scope}/${open5eKinds.join(',')}/${open5eQuery}/${o5Retry}`;
  const [o5Loaded, setO5Loaded] = useState<{ key: string; state: Open5eState } | null>(null);
  const open5e: Open5eState = !open5eKey
    ? { status: 'idle' }
    : o5Loaded?.key === open5eKey
      ? o5Loaded.state
      : { status: 'loading' };

  useEffect(() => {
    if (!open5eKey || !scope) return;
    let current = true;
    const timer = setTimeout(() => {
      Promise.all(open5eKinds.map((c) => searchOpen5e(scope, c, open5eQuery))).then(
        (lists) => current && setO5Loaded({ key: open5eKey, state: { status: 'ready', hits: lists.flat() } }),
        (e: Error) => current && setO5Loaded({ key: open5eKey, state: { status: 'error', message: e.message } }),
      );
    }, OPEN5E_DELAY);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key covers scope, categories and query
  }, [open5eKey]);

  const matches = useMemo(() => (list.status === 'ready' ? searchRefs(list.refs, query) : []), [list, query]);
  const visible = matches.slice(0, shown);
  const open5eHits = open5e.status === 'ready' ? open5e.hits : [];

  // Load the details of the visible results, for the line under each name (answers are cached).
  useEffect(() => {
    let current = true;
    for (const ref of visible) {
      if (docs[ref.url]) continue;
      // A creature's spells are fetched with it, so they come with their text.
      (kind === 'monsters' ? getDetail(ref).then((doc) => withSpellDocs(doc)) : getDetail(ref)).then(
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

  const severalCategories = !!categoryChoices && category === 'all';

  /** Where a result comes from, shown when the search spans several sources or categories. */
  function origin(hit: SrdHit): string[] {
    return [
      ...(edition === 'all' ? [srdLabel(hit.edition)] : []),
      ...(severalCategories ? [categoryLabel(hit.category)] : []),
    ];
  }

  function open5eEntry(hit: Open5eHit): SrdEntry {
    if (hit.category === 'spells') return { kind: 'spells', entry: open5eSpell(hit) };
    if (hit.category === 'creatures') return { kind: 'monsters', entry: open5eCreature(hit) };
    if (hit.category === 'items' || hit.category === 'magicitems') return { kind: 'equipment', entry: open5eItem(hit) };
    return { kind: 'features', entry: open5eFeature(hit) };
  }

  /** The line under an Open5e result: what it is, like the D&D 5e API results. */
  function open5eLine(hit: Open5eHit): string {
    if (hit.category === 'creatures') return open5eCreatureKind(hit.doc);
    if (hit.category === 'items' || hit.category === 'magicitems') return describeOpen5eItem(hit.doc);
    return describeOpen5e(hit);
  }

  const srdLoading = list.status === 'loading';
  const open5eBusy = open5e.status === 'loading';
  const nothing = !srdLoading && !open5eBusy && matches.length === 0 && open5eHits.length === 0;
  const open5eHint =
    scope && open5eKinds.length && !open5eQuery
      ? edition === null
        ? `Type at least ${OPEN5E_MIN_QUERY} letters to search Open5e.`
        : `Type at least ${OPEN5E_MIN_QUERY} letters to search Open5e too.`
      : null;

  return (
    <div className="srd-search">
      <div className="srd-search__filters">
        <select
          className="text-input"
          aria-label="Source"
          value={source}
          onChange={(e) => {
            setSource(e.target.value as SrdSource);
            setShown(PAGE);
            setOpen(null);
          }}
        >
          {SOURCE_CHOICES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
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
        ref={searchRef}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => {
          setQuery(e.target.value);
          setShown(PAGE);
        }}
      />
      {unavailable ? (
        <p className="text-muted feature-library__none">{unavailable}</p>
      ) : (
        <>
          {srdLoading && (
            <p className="text-muted feature-library__none" role="status">
              Loading from dnd5eapi.co…
            </p>
          )}
          {list.status === 'error' && (
            <div className="feature-library__error" role="alert">
              <span>Could not reach the SRD API ({list.message}). Check the internet connection.</span>
              <button type="button" className="text-button" onClick={() => setRetry((n) => n + 1)}>
                <Icon name="refresh" size={14} />
                Try again
              </button>
            </div>
          )}
          {open5e.status === 'error' && (
            <div className="feature-library__error" role="alert">
              <span>Could not reach Open5e ({open5e.message}).</span>
              <button type="button" className="text-button" onClick={() => setO5Retry((n) => n + 1)}>
                <Icon name="refresh" size={14} />
                Try again
              </button>
            </div>
          )}
          {nothing && list.status !== 'error' && open5e.status !== 'error' && (!open5eHint || edition !== null) && (
            <p className="text-muted feature-library__none">No matches</p>
          )}
          {(visible.length > 0 || open5eHits.length > 0) && (
            <ul className="srd-search__results" aria-label="SRD results">
              {visible.map((ref) => {
                const doc = docs[ref.url];
                const loadedDoc = doc && doc !== 'error' ? doc : null;
                return (
                  <ResultRow
                    key={ref.url}
                    name={displayName(ref.name)}
                    line={[...origin(ref), loadedDoc ? describeDoc(ref.edition, ref.category, loadedDoc) : '']}
                    item={loadedDoc ? convert(ref, loadedDoc) : null}
                    failed={doc === 'error'}
                    expanded={open === ref.url}
                    onToggle={() => setOpen(open === ref.url ? null : ref.url)}
                    actions={actions}
                    menu={menu}
                    draggable={draggable}
                  />
                );
              })}
              {open5eHits.map((hit) => {
                const id = `open5e:${hit.category}:${hit.key}`;
                return (
                  <ResultRow
                    key={id}
                    name={hit.name}
                    line={[
                      documentLabel(hit.document),
                      severalCategories ? categoryLabel(srdCategoryOf(hit.category)) : '',
                      open5eLine(hit),
                    ]}
                    item={open5eEntry(hit)}
                    failed={false}
                    expanded={open === id}
                    onToggle={() => setOpen(open === id ? null : id)}
                    actions={actions}
                    menu={menu}
                    draggable={draggable}
                  />
                );
              })}
            </ul>
          )}
          {open5eBusy && (
            <p className="text-muted feature-library__none" role="status">
              Searching Open5e…
            </p>
          )}
          {open5eHint && <p className="text-muted srd-search__hint">{open5eHint}</p>}
        </>
      )}
      {!unavailable && matches.length > shown && (
        <button type="button" className="text-button srd-search__more" onClick={() => setShown((n) => n + PAGE)}>
          Show more ({matches.length - shown} left)
        </button>
      )}
      {edition !== null && (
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
      )}
      {scope && open5eKinds.length > 0 && (
        <p className="text-muted srd-search__attribution">
          Third-party data from{' '}
          <a href="https://open5e.com" target="_blank" rel="noreferrer">
            Open5e
          </a>
          , published by each named publisher under the Open Game License 1.0a or Creative Commons, as stated in the
          document.
        </p>
      )}
    </div>
  );
}

/** One result: its name and origin line and a preview; pressing it opens a popup with its text and the actions. */
function ResultRow({
  name,
  line,
  item,
  failed,
  expanded,
  onToggle,
  actions,
  menu,
  draggable,
}: {
  name: string;
  line: string[];
  item: SrdEntry | null;
  failed: boolean;
  expanded: boolean;
  onToggle: () => void;
  actions: (item: SrdEntry) => ReactNode;
  menu?: (item: SrdEntry) => MenuEntry[] | Promise<MenuEntry[]>;
  draggable: boolean;
}) {
  const text = line.filter(Boolean).join(' · ');
  return (
    <li
      className="srd-search__item"
      {...(draggable && item ? srdDragProps(item) : {})}
      onContextMenu={(e) => {
        if (!item || !menu) return;
        e.preventDefault();
        const at = { x: e.clientX, y: e.clientY };
        void Promise.resolve(menu(item)).then((entries) => entries.length && openMenu(at, entries, `${name} options`));
      }}
    >
      <button type="button" className="feature-library__pick" aria-haspopup="dialog" onClick={onToggle}>
        <span className="feature-library__name">
          <strong>{name}</strong>
          {text && <span className="text-muted"> · {text}</span>}
        </span>
        {item && (
          <span className="feature-library__description text-muted">
            <InlinePreview text={previewText(item)} />
          </span>
        )}
        {failed && <span className="text-muted">Could not load the details.</span>}
      </button>
      {expanded && item && (
        <Popup open title={name} onClose={onToggle} footer={<div className="srd-search__actions">{actions(item)}</div>}>
          {text && <p className="text-muted">{text}</p>}
          <MarkdownField label={`${name} description`} value={item.entry.description ?? ''} editable={false} />
        </Popup>
      )}
    </li>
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
