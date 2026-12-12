import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import { Popup } from '../../app/dialogs/Popup';
import { dataFileLabels } from '../../types/dataFile';
import type { Initiative } from '../../types/initiative';
import type { Party } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import type { Tables } from '../../types/tables';
import { useDocuments } from '../documents/documentStore';
import { InitiativeView } from '../initiative/InitiativeView';
import { PartyView } from '../party/PartyView';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { TablesView } from '../tables/TablesView';
import { findTable, parseTables } from './anchors';
import { sectionOf, type EmbedTarget } from './embeds';
import { useLinkActions } from './linkActions';
import { Rendered } from './TextView';

/**
 * The tile `![[Doc]]`, `![[Doc#Heading]]` and `![[Tables#Table]]` show: a small scrollable frame that renders the
 * file in **view mode**, read-only (a text, the section under a heading, a stat sheet, initiative, party or Random
 * Tables file, or one table as a card with a roll button). The title opens the file in the focused tile, the button
 * at the top right enlarges the tile as a popup. Used by the rendered text (React) and the live editor (`mountEmbed`).
 * See docs/ui/Text View.md#Embeds
 */

/** How deep embeds sit inside embeds; deeper ones are not drawn (a text that embeds itself would never end). */
const DepthContext = createContext(0);
const MAX_DEPTH = 2;

const noop = () => undefined;

export function EmbedPreview({ target, open }: { target: EmbedTarget; open: (target: EmbedTarget) => void }) {
  const depth = useContext(DepthContext);
  if (depth >= MAX_DEPTH)
    return (
      <Shell title={target.file} type="" onOpen={() => open(target)}>
        <p className="embed__missing">Embeds inside embeds are not shown further.</p>
      </Shell>
    );
  return (
    <DepthContext.Provider value={depth + 1}>
      <Loaded target={target} open={open} />
    </DepthContext.Provider>
  );
}

function Loaded({ target, open }: { target: EmbedTarget; open: (target: EmbedTarget) => void }) {
  const { file, heading } = target;
  const doc = useDocuments((s) => s.docs[file]);
  const actions = useLinkActions(file, false);
  useEffect(() => {
    if (!doc) void useDocuments.getState().load(file);
  }, [file, doc]);
  const onOpen = () => open(target);
  const name = file.replace(/^.*\//, '').replace(/\.[^.]+$/, '');

  if (!doc) return <Shell title={file} type="" onOpen={onOpen} loading />;
  if (doc.error)
    return (
      <Shell title={file} type="" onOpen={onOpen}>
        <p className="embed__missing">{file} could not be read</p>
      </Shell>
    );

  if (/\.(md|markdown)$/i.test(file)) {
    const section = sectionOf(doc.text, heading);
    return (
      <Shell title={heading || name} type="Text" onOpen={onOpen}>
        {section === null ? (
          <p className="embed__missing">{`Heading "${heading}" not found in ${name}`}</p>
        ) : (
          <Rendered path={file} text={section} actions={actions} scroll={false} />
        )}
      </Shell>
    );
  }

  const parsed = doc.parsed;
  if (parsed.status !== 'valid')
    return (
      <Shell title={file.replace(/^.*\//, '')} type="File" onOpen={onOpen}>
        <p className="embed__missing">This file has no view to show.</p>
      </Shell>
    );
  const type = dataFileLabels[parsed.type];
  switch (parsed.type) {
    case 'statSheet':
      return (
        <Shell title={(parsed.data as StatSheet).name} type={type} onOpen={onOpen}>
          <StatSheetView path={file} sheet={parsed.data as StatSheet} mode="view" writable={false} onChange={noop} />
        </Shell>
      );
    case 'initiative':
      return (
        <Shell title={(parsed.data as Initiative).name} type={type} onOpen={onOpen}>
          <InitiativeView
            path={file}
            initiative={parsed.data as Initiative}
            mode="view"
            writable={false}
            onChange={noop}
          />
        </Shell>
      );
    case 'party':
      return (
        <Shell title={(parsed.data as Party).name} type={type} onOpen={onOpen}>
          <PartyView path={file} party={parsed.data as Party} mode="view" writable={false} onChange={noop} />
        </Shell>
      );
    case 'tables': {
      const tables = parsed.data as Tables;
      // A file with a single table is shown as that table's tile, like `![[Tables#Table]]`.
      const only = !heading && tables.tables.length === 1 ? tables.tables[0] : null;
      if (only) return <CardPreview file={file} tables={{ ...tables, tables: [only] }} onOpen={onOpen} />;
      if (heading) {
        const table = findTable(parseTables(doc.text) ?? tables, heading);
        if (!table)
          return (
            <Shell title={tables.name || file} type={type} onOpen={onOpen}>
              <p className="embed__missing">{`Table "${heading}" not found in ${tables.name}`}</p>
            </Shell>
          );
        return <CardPreview file={file} tables={{ ...tables, tables: [table] }} onOpen={onOpen} />;
      }
      return (
        <Shell title={tables.name} type={type} onOpen={onOpen}>
          <TablesView path={file} tables={tables} mode="view" writable={false} onChange={noop} />
        </Shell>
      );
    }
  }
}

/**
 * One table of a Random Tables file, drawn as the card of the tables view (view mode, nothing editable) without a
 * tile head: the table's own name stays, a click on it opens the file. The enlarge button shows only when the card
 * is taller than the tile.
 */
function CardPreview({ file, tables, onOpen }: { file: string; tables: Tables; onOpen: () => void }) {
  const [popup, setPopup] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, []);
  const card = <TablesView path={file} tables={tables} mode="view" writable={false} onChange={noop} bare />;
  const title = tables.tables[0]?.name.trim() || tables.name.trim() || file;
  return (
    <div className="embed__panel embed__panel--card">
      <div
        ref={body}
        className="embed__body embed__body--card"
        onClick={(e) => e.target instanceof Element && e.target.closest('.tables__name') && onOpen()}
      >
        {card}
      </div>
      {overflows && (
        <button
          type="button"
          className="icon-button icon-button--small embed__enlarge embed__enlarge--corner"
          title="Enlarge"
          onClick={() => setPopup(true)}
        >
          <Icon name="expand" size={14} label="Enlarge" />
        </button>
      )}
      {popup && (
        <Popup open title={title} onClose={() => setPopup(false)}>
          <div className="embed__large">{card}</div>
        </Popup>
      )}
    </div>
  );
}

/** Frame of a tile: title (opens the file), type, optional buttons, the enlarge button and the scrollable body. */
function Shell({
  title,
  type,
  onOpen,
  extras,
  loading,
  children,
}: {
  title: string;
  type: string;
  onOpen: () => void;
  extras?: ReactNode;
  loading?: boolean;
  children?: ReactNode;
}) {
  const [popup, setPopup] = useState(false);
  const body = loading ? <p className="embed__loading">Loading…</p> : children;
  return (
    <div className="embed__panel">
      <div className="embed__head">
        <button type="button" className="embed__title" title="Open" onClick={onOpen}>
          {title}
        </button>
        <span className="embed__type">{type}</span>
        {extras}
        <button
          type="button"
          className="icon-button icon-button--small embed__enlarge"
          title="Enlarge"
          onClick={() => setPopup(true)}
        >
          <Icon name="expand" size={14} label="Enlarge" />
        </button>
      </div>
      <div className="embed__body">{body}</div>
      {popup && (
        <Popup open title={title} onClose={() => setPopup(false)}>
          <div className="embed__large">{body}</div>
        </Popup>
      )}
    </div>
  );
}
