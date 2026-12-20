import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import type { CreatureHit, CreatureSource } from '../../systems/types';
import type { StatSheet } from '../../types/statSheet';
import { CreatureActions } from '../srd/CreatureActions';
import { creatureDragProps } from '../srd/srdDrag';
import { SearchResultRow } from '../library/SearchResultRow';
import { closeCreatures, useCreaturePicker, type CreatureRequest } from '../srd/creaturePicker';
import {
  filterByName,
  listImports,
  sourceOptionsNow,
  useCreatureSources,
  useSourceInfo,
  useSourceOptions,
  useSourcePrefs,
  type ImportedCreature,
} from './creatureSources';
import { SourceDataControls, SourceProgress, SourceSetupChoice } from './SourceData';
import '../../styles/library.css';

/**
 * Dialog that finds a creature in the creature sources of the campaign's game system (Draw Steel's Steel Compendium),
 * mounted once in App.tsx next to the SRD one: as a new stat sheet file, or as initiative participants or party
 * members. Each source can have options (how its files are read) and imported files.
 * See docs/concepts/Creature Sources.md#In the app
 */
export function CreatureSourceDialog() {
  const request = useCreaturePicker((s) => (s.dialog === 'sources' ? s.request : null));
  const open = request !== null;
  const ref = useRef<HTMLDialogElement>(null);
  const sources = useCreatureSources();
  const last = useSourcePrefs((s) => s.last);
  const source = sources.find((s) => s.id === last) ?? sources[0];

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
      aria-labelledby="creature-source-title"
      onClose={closeCreatures}
      onClick={(e) => e.target === e.currentTarget && closeCreatures()}
    >
      <header className="settings__header">
        <h2 id="creature-source-title">
          {request && request.target !== 'file' ? 'Add a creature' : 'New stat sheet'}
          {source && sources.length === 1 ? ` from ${source.name}` : ''}
        </h2>
        <button type="button" className="icon-button" onClick={closeCreatures} title="Close">
          <Icon name="close" label="Close creature search" />
        </button>
      </header>
      {/* Mounted only while open, so the search starts empty every time. */}
      {open && source && request && (
        <div className="feature-library__body">
          <CreatureSourceSearch request={request} />
        </div>
      )}
    </dialog>
  );
}

/**
 * The search of the creature sources: a chooser when there are several, then the chosen source's search. Used by the
 * dialog and inline in the library's stat sheets (*Search …*, like *Search the SRD*).
 */
export function CreatureSourceSearch({
  request,
  draggable = false,
}: {
  request: CreatureRequest;
  /** Results can be dragged out (the library tab). */
  draggable?: boolean;
}) {
  const sources = useCreatureSources();
  const last = useSourcePrefs((s) => s.last);
  const [chosen, setChosen] = useState<string | null>(null);
  const source = sources.find((s) => s.id === (chosen ?? last)) ?? sources[0];
  if (!source) return null;
  return (
    <>
      {sources.length > 1 && (
        <div className="segmented" role="group" aria-label="Creature source">
          {sources.map((s) => (
            <button
              key={s.id}
              type="button"
              className="segmented__button"
              aria-pressed={s.id === source.id}
              onClick={() => {
                setChosen(s.id);
                useSourcePrefs.getState().setLast(s.id);
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      <SourcePanel key={source.id} source={source} request={request} draggable={draggable} />
    </>
  );
}

/** A result: found online (loaded when chosen) or in the imported files (the sheet is at hand). */
interface Result extends CreatureHit {
  imported?: ImportedCreature;
}

type SearchState =
  { status: 'loading' } | { status: 'ready'; results: Result[] } | { status: 'error'; message: string };

function SourcePanel({
  source,
  request,
  draggable,
}: {
  source: CreatureSource;
  request: CreatureRequest;
  draggable: boolean;
}) {
  const options = useSourceOptions(source);
  const [query, setQuery] = useState('');
  const [retry, setRetry] = useState(0);
  const [imports, setImports] = useState<ImportedCreature[] | null>(null);
  const { version } = useSourceInfo(source.id);
  /** A source with standard data searches only what is stored (downloaded or imported), never online. */
  const offline = !!source.download;
  const [loaded, setLoaded] = useState<{ key: string; online: SearchState } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchRef.current?.focus();
  }, []);
  useEffect(() => {
    let current = true;
    void listImports(source.id).then((list) => current && setImports(list));
    return () => {
      current = false;
    };
  }, [source.id, version]);

  const local = imports
    ? filterByName(imports, query).map((c): Result => ({
        key: `file:${c.key}`,
        name: c.name,
        // Stored standard data needs no note; next to online results, imported ones are marked.
        summary: offline ? undefined : 'Imported file',
        imported: c,
      }))
    : [];
  // The online result belongs to one query, set of options and attempt; anything else is still loading.
  const searchKey = `${query}\n${retry}\n${JSON.stringify(options)}`;
  const online: SearchState =
    !source.search || offline
      ? { status: 'ready', results: [] }
      : loaded?.key === searchKey
        ? loaded.online
        : { status: 'loading' };

  // Online search starts when typing pauses. A change of the options (the repository, say) searches again.
  useEffect(() => {
    if (!source.search || offline) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        Promise.resolve()
          .then(() => source.search!(query, sourceOptionsNow(source), controller.signal))
          .then(
            (hits) =>
              !controller.signal.aborted && setLoaded({ key: searchKey, online: { status: 'ready', results: hits } }),
            (e: Error) =>
              !controller.signal.aborted &&
              setLoaded({ key: searchKey, online: { status: 'error', message: e.message } }),
          );
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [source, query, searchKey, offline]);

  // Imported creatures stay usable while the online part is loading or down.
  const state: SearchState =
    imports === null
      ? { status: 'loading' }
      : online.status === 'ready'
        ? { status: 'ready', results: [...local, ...online.results] }
        : online.status === 'error' && local.length > 0
          ? { status: 'ready', results: local }
          : online.status === 'loading' && local.length > 0
            ? { status: 'ready', results: local }
            : online;

  // First use: nothing stored yet. Ask whether to download the standard data or to import files by hand.
  if (offline && imports !== null && imports.length === 0)
    return (
      <div className="srd-search">
        <SourceSetupChoice source={source} />
        <SourceSettings source={source} />
      </div>
    );

  return (
    <div className="srd-search">
      <SourceProgress source={source} />
      <input
        ref={searchRef}
        type="search"
        className="text-input"
        placeholder={`Search ${source.name}`}
        aria-label={`Search ${source.name}`}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {state.status === 'loading' && (
        <p className="text-muted feature-library__none" role="status">
          Searching…
        </p>
      )}
      {state.status === 'error' && (
        <div className="feature-library__error" role="alert">
          <span>
            Could not reach {source.name} ({state.message}). Check the source settings below, or import files.
          </span>
          <button type="button" className="text-button" onClick={() => setRetry((n) => n + 1)}>
            <Icon name="refresh" size={14} />
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && state.results.length === 0 && (
        <p className="text-muted feature-library__none">No matches</p>
      )}
      {state.status === 'ready' && state.results.length > 0 && (
        <ul className="srd-search__results" aria-label={`${source.name} results`}>
          {state.results.map((hit, i) => (
            // The first results are loaded right away when they can be dragged: a drag needs the sheet at hand.
            <ResultRow
              key={hit.key}
              source={source}
              hit={hit}
              request={request}
              draggable={draggable}
              preload={draggable && i < 20}
            />
          ))}
        </ul>
      )}
      <SourceSettings source={source} />
    </div>
  );
}

function ResultRow({
  source,
  hit,
  request,
  draggable,
  preload,
}: {
  source: CreatureSource;
  hit: Result;
  request: CreatureRequest;
  draggable: boolean;
  preload: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [fetched, setFetched] = useState<{ key: string; sheet?: StatSheet; error?: string } | null>(null);

  useEffect(() => {
    if (!(open || preload) || hit.imported) return;
    if (!source.load) return;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => source.load!(hit, sourceOptionsNow(source), controller.signal))
      .then(
        (sheet) => !controller.signal.aborted && setFetched({ key: hit.key, sheet }),
        (e: Error) => !controller.signal.aborted && setFetched({ key: hit.key, error: e.message }),
      );
    return () => controller.abort();
  }, [open, preload, hit, source]);

  const result = hit.imported ? { key: hit.key, sheet: hit.imported.sheet } : fetched?.key === hit.key ? fetched : null;
  const sheet = result?.sheet;
  const error = !source.load && !hit.imported ? 'This source cannot load creatures' : result?.error;

  return (
    <SearchResultRow
      name={hit.name}
      line={[hit.summary ?? '']}
      preview={sheet ? creaturePreview(sheet) : undefined}
      description={sheet ? creatureText(sheet) : undefined}
      status={error ? { error } : sheet || !(open || preload) ? undefined : 'loading'}
      expanded={open}
      onToggle={() => setOpen((o) => !o)}
      actions={sheet ? <CreatureActions sheet={sheet} request={request} /> : null}
      dragProps={draggable && sheet ? creatureDragProps(sheet) : undefined}
    />
  );
}

/** The popup text of a creature: its features (traits and abilities), like the SRD creature text. */
function creatureText(sheet: StatSheet): string {
  return sheet.features.map((f) => `**${f.name}.** ${f.description ?? ''}`.trim()).join('\n\n');
}

/** The line under the name: the names of its features. */
function creaturePreview(sheet: StatSheet): string {
  return sheet.features.map((f) => f.name).join(', ');
}

/** The source's options, importing downloaded files, and the licence note. */
function SourceSettings({ source }: { source: CreatureSource }) {
  const values = useSourceOptions(source);
  const hasOptions = (source.options?.length ?? 0) > 0;

  return (
    <>
      {(hasOptions || source.parseFile || source.download) && (
        <details className="srd-search__settings">
          <summary>Source settings and data</summary>
          {hasOptions && (
            <div className="srd-search__options">
              {source.options!.map((option) => {
                const id = `source-${source.id}-${option.id}`;
                const set = (value: string | boolean) =>
                  useSourcePrefs.getState().setOption(source.id, option.id, value);
                return (
                  <div key={option.id} className="setting">
                    <label className={option.type === 'boolean' ? 'setting--toggle' : 'setting__label'} htmlFor={id}>
                      <span className="setting__label">{option.label}</span>
                      {option.type === 'boolean' && (
                        <input
                          id={id}
                          type="checkbox"
                          className="switch"
                          checked={values[option.id] === true}
                          onChange={(e) => set(e.target.checked)}
                        />
                      )}
                    </label>
                    {option.type === 'text' && (
                      <input
                        id={id}
                        type="text"
                        className="text-input"
                        value={String(values[option.id] ?? '')}
                        onChange={(e) => set(e.target.value)}
                      />
                    )}
                    {option.type === 'select' && (
                      <select
                        id={id}
                        className="text-input"
                        value={String(values[option.id] ?? '')}
                        onChange={(e) => set(e.target.value)}
                      >
                        {option.choices?.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    )}
                    {option.hint && <p className="setting__hint">{option.hint}</p>}
                  </div>
                );
              })}
              <button
                type="button"
                className="text-button"
                onClick={() => useSourcePrefs.getState().resetOptions(source.id)}
              >
                Reset to defaults
              </button>
            </div>
          )}
          {(source.parseFile || source.download) && (
            <div className="srd-search__files">
              <SourceDataControls source={source} progress={false} />
            </div>
          )}
        </details>
      )}
      {(source.attribution || source.homepage) && (
        <p className="text-muted srd-search__attribution">
          {source.homepage && (
            <>
              <a href={source.homepage} target="_blank" rel="noreferrer">
                {source.name}
              </a>
              .{' '}
            </>
          )}
          {source.attribution}
        </p>
      )}
    </>
  );
}
