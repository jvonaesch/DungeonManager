import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import type { CreatureHit, CreatureSource } from '../../systems/types';
import type { StatSheet } from '../../types/statSheet';
import { CreatureActions } from '../srd/CreatureActions';
import { closeCreatures, useCreaturePicker, type CreatureRequest } from '../srd/creaturePicker';
import {
  clearImports,
  filterByName,
  importFiles,
  listImports,
  sourceOptionsNow,
  useCreatureSources,
  useSourceOptions,
  useSourcePrefs,
  type ImportedCreature,
} from './creatureSources';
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
  const [chosen, setChosen] = useState<string | null>(null);
  const source = sources.find((s) => s.id === (chosen ?? last)) ?? sources[0];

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
          <SourcePanel key={source.id} source={source} request={request} />
        </div>
      )}
    </dialog>
  );
}

/** A result: found online (loaded when chosen) or in the imported files (the sheet is at hand). */
interface Result extends CreatureHit {
  imported?: ImportedCreature;
}

type SearchState =
  { status: 'loading' } | { status: 'ready'; results: Result[] } | { status: 'error'; message: string };

function SourcePanel({ source, request }: { source: CreatureSource; request: CreatureRequest }) {
  const options = useSourceOptions(source);
  const [query, setQuery] = useState('');
  const [retry, setRetry] = useState(0);
  const [imports, setImports] = useState<ImportedCreature[] | null>(null);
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
  }, [source.id]);

  const local = imports
    ? filterByName(imports, query).map((c): Result => ({
        key: `file:${c.key}`,
        name: c.name,
        summary: 'Imported file',
        imported: c,
      }))
    : [];
  // The online result belongs to one query, set of options and attempt; anything else is still loading.
  const searchKey = `${query}\n${retry}\n${JSON.stringify(options)}`;
  const online: SearchState = !source.search
    ? { status: 'ready', results: [] }
    : loaded?.key === searchKey
      ? loaded.online
      : { status: 'loading' };

  // Online search starts when typing pauses. A change of the options (the repository, say) searches again.
  useEffect(() => {
    if (!source.search) return;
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
  }, [source, query, searchKey]);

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

  return (
    <div className="srd-search">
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
          {state.results.map((hit) => (
            <ResultRow key={hit.key} source={source} hit={hit} request={request} />
          ))}
        </ul>
      )}
      <SourceSettings
        source={source}
        imports={imports?.length ?? 0}
        onImported={() => void listImports(source.id).then(setImports)}
      />
    </div>
  );
}

function ResultRow({ source, hit, request }: { source: CreatureSource; hit: Result; request: CreatureRequest }) {
  const [open, setOpen] = useState(false);
  const [fetched, setFetched] = useState<{ key: string; sheet?: StatSheet; error?: string } | null>(null);

  useEffect(() => {
    if (!open || hit.imported) return;
    if (!source.load) return;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => source.load!(hit, sourceOptionsNow(source), controller.signal))
      .then(
        (sheet) => !controller.signal.aborted && setFetched({ key: hit.key, sheet }),
        (e: Error) => !controller.signal.aborted && setFetched({ key: hit.key, error: e.message }),
      );
    return () => controller.abort();
  }, [open, hit, source]);

  const result = hit.imported ? { key: hit.key, sheet: hit.imported.sheet } : fetched?.key === hit.key ? fetched : null;
  const sheet = result?.sheet;
  const error = !source.load && !hit.imported ? 'This source cannot load creatures' : result?.error;

  return (
    <li className="srd-search__item">
      <button type="button" className="feature-library__pick" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="feature-library__name">
          <strong>{hit.name}</strong>
          {hit.summary && <span className="text-muted"> · {hit.summary}</span>}
        </span>
      </button>
      {open && (
        <div className="srd-search__actions">
          {!sheet && !error && (
            <span className="text-muted" role="status">
              Loading…
            </span>
          )}
          {error && (
            <span className="text-muted" role="alert">
              Could not load it ({error}).
            </span>
          )}
          {sheet && <CreatureActions sheet={sheet} request={request} />}
        </div>
      )}
    </li>
  );
}

/** The source's options, importing downloaded files, and the licence note. */
function SourceSettings({
  source,
  imports,
  onImported,
}: {
  source: CreatureSource;
  imports: number;
  onImported: () => void;
}) {
  const values = useSourceOptions(source);
  const input = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState('');
  const hasOptions = (source.options?.length ?? 0) > 0;

  const readFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const texts = await Promise.all([...files].map(async (f) => ({ name: f.name, text: await f.text() })));
    const result = await importFiles(source, texts, sourceOptionsNow(source));
    onImported();
    const failed = result.failed.map((f) => `${f.name}: ${f.error}`).join(' ');
    setReport(
      `${result.added} creature${result.added === 1 ? '' : 's'} imported.${failed ? ` Not read: ${failed}` : ''}`,
    );
  };

  return (
    <>
      {(hasOptions || source.parseFile) && (
        <details className="srd-search__settings">
          <summary>Source settings and files</summary>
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
          {source.parseFile && (
            <div className="srd-search__files">
              <p className="text-muted">
                Downloaded the files yourself? Import them here; the options above say how they are read. They stay on
                this device.
              </p>
              <div className="srd-search__actions">
                <button type="button" className="secondary-button" onClick={() => input.current?.click()}>
                  <Icon name="download" size={14} />
                  Import files…
                </button>
                {imports > 0 && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      void clearImports(source.id).then(() => (setReport('Imported creatures removed.'), onImported()))
                    }
                  >
                    <Icon name="trash" size={14} />
                    Remove {imports} imported
                  </button>
                )}
              </div>
              <input
                ref={input}
                type="file"
                multiple
                accept={source.fileAccept}
                hidden
                aria-label={`${source.name} files`}
                onChange={(e) => {
                  void readFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              {report && (
                <p className="text-muted" role="status">
                  {report}
                </p>
              )}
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
