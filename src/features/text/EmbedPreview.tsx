import type { TabOpen } from '../workspace/workspaceStore';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
import { SpellListView } from '../spell-list/SpellListView';
import type { SpellList } from '../../types/spellList';
import { findCard, findSpell, findTable, parseCardIndex, parseSpellList, parseTables } from './anchors';
import { CardIndexView } from '../cards/CardIndexView';
import type { CardIndex } from '../../types/cardIndex';
import type { ItemFile } from '../../types/item';
import { ItemFileView } from '../items/ItemFileView';
import { sectionOf, type EmbedTarget } from './embeds';
import { EntryBody } from '../library/LibraryEntryCard';
import { editLibraryEntry, openLibraryEntry } from '../library/libraryCardStore';
import { libraryEntryOf, useLibraryVersion, KIND_NOUN, type LibraryHit } from '../library/libraryRef';
import { fromLibraryTable, type LibraryTable } from '../library/tableLibrary';
import { asksTab, useLinkActions } from './linkActions';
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

/** The library entries whose embeds enclose this one (`kind:scope:name`), so an entry that embeds itself stops at once. */
const LibraryChain = createContext<string[]>([]);
const chainKey = (h: LibraryHit) => `${h.kind}:${h.scope}:${h.name.trim().toLocaleLowerCase()}`;

/** Set for the preview of a file card: the card draws the head (title, enlarge), the preview only its body. */
const FramelessContext = createContext(false);

const noop = () => undefined;

/** What a press on an embed tells: the modifier keys. */
type Press = { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean };

export function EmbedPreview({
  target,
  open,
  frameless = false,
}: {
  target: EmbedTarget;
  open: (target: EmbedTarget, newTab: TabOpen) => void;
  /** Without the tile's head (title, type, enlarge button): the body of the file's view only. */
  frameless?: boolean;
}) {
  const depth = useContext(DepthContext);
  const inner = <EmbedBody target={target} open={open} depth={depth} />;
  // Always set, so an embed inside a file card's preview keeps its own head.
  return <FramelessContext.Provider value={frameless}>{inner}</FramelessContext.Provider>;
}

function EmbedBody({
  target,
  open,
  depth,
}: {
  target: EmbedTarget;
  open: (target: EmbedTarget, newTab: TabOpen) => void;
  depth: number;
}) {
  if (target.library) return <LibraryEmbed hit={target.library} depth={depth} />;
  if (depth >= MAX_DEPTH)
    return (
      <Shell title={target.file} type="" onOpen={(e) => open(target, asksTab(e))}>
        <p className="embed__missing">Embeds inside embeds are not shown further.</p>
      </Shell>
    );
  return (
    <DepthContext.Provider value={depth + 1}>
      <Loaded target={target} open={open} />
    </DepthContext.Provider>
  );
}

function Loaded({ target, open }: { target: EmbedTarget; open: (target: EmbedTarget, newTab: TabOpen) => void }) {
  const { file, heading } = target;
  const doc = useDocuments((s) => s.docs[file]);
  const actions = useLinkActions(file, false);
  useEffect(() => {
    if (!doc) void useDocuments.getState().load(file);
  }, [file, doc]);
  const onOpen = (e: Press) => open(target, asksTab(e));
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
    case 'spellList': {
      const spellList = parsed.data as SpellList;
      // A file with a single spell is shown as that spell's tile, like `![[Spells#Spell]]`.
      const only = !heading && spellList.spells.length === 1 ? spellList.spells[0] : null;
      if (only) return <SpellPreview file={file} lists={{ ...spellList, spells: [only] }} onOpen={onOpen} />;
      if (heading) {
        const spell = findSpell(parseSpellList(doc.text) ?? spellList, heading);
        if (!spell)
          return (
            <Shell title={spellList.name || file} type={type} onOpen={onOpen}>
              <p className="embed__missing">{`Spell "${heading}" not found in ${spellList.name}`}</p>
            </Shell>
          );
        return <SpellPreview file={file} lists={{ ...spellList, spells: [spell] }} onOpen={onOpen} />;
      }
      return (
        <Shell title={spellList.name} type={type} onOpen={onOpen}>
          <SpellListView path={file} lists={spellList} mode="view" writable={false} onChange={noop} />
        </Shell>
      );
    }
    case 'item':
      return (
        <Shell title={(parsed.data as ItemFile).name} type={type} onOpen={onOpen}>
          <ItemFileView path={file} item={parsed.data as ItemFile} mode="view" writable={false} onChange={noop} />
        </Shell>
      );
    case 'cardIndex': {
      const cards = parsed.data as CardIndex;
      // A file with a single card is shown as that card's tile, like `![[Cards#Card]]`.
      const only = !heading && cards.cards.length === 1 ? cards.cards[0] : null;
      const card = heading ? findCard(parseCardIndex(doc.text) ?? cards, heading) : only;
      if (heading && !card)
        return (
          <Shell title={cards.name || file} type={type} onOpen={onOpen}>
            <p className="embed__missing">{`Card "${heading}" not found in ${cards.name}`}</p>
          </Shell>
        );
      if (card)
        return (
          <div className="embed__panel embed__panel--card">
            <div
              className="embed__body embed__body--card"
              onClick={(e) => e.target instanceof Element && e.target.closest('.tables__name') && onOpen(e)}
            >
              <CardIndexView
                path={file}
                index={{ ...cards, cards: [card] }}
                mode="view"
                writable={false}
                onChange={noop}
                bare
              />
            </div>
          </div>
        );
      return (
        <Shell title={cards.name} type={type} onOpen={onOpen}>
          <CardIndexView path={file} index={cards} mode="view" writable={false} onChange={noop} />
        </Shell>
      );
    }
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
 * tile head: the table's own name stays, a click on it opens the file. It is shown in full (no scrolling tile, no
 * enlarge button).
 */
function CardPreview({ file, tables, onOpen }: { file: string; tables: Tables; onOpen: (e: Press) => void }) {
  const card = <TablesView path={file} tables={tables} mode="view" writable={false} onChange={noop} bare />;
  return (
    <div className="embed__panel embed__panel--card">
      <div
        className="embed__body embed__body--card"
        onClick={(e) => e.target instanceof Element && e.target.closest('.tables__name') && onOpen(e)}
      >
        {card}
      </div>
    </div>
  );
}

/** One spell of a Spell List file, drawn as a card of the spell list view (view mode, nothing editable). */
function SpellPreview({ file, lists, onOpen }: { file: string; lists: SpellList; onOpen: (e: Press) => void }) {
  return (
    <div className="embed__panel embed__panel--card">
      <div
        className="embed__body embed__body--card"
        onClick={(e) => e.target instanceof Element && e.target.closest('.tables__name') && onOpen(e)}
      >
        <SpellListView path={file} lists={lists} mode="view" writable={false} onChange={noop} bare />
      </div>
    </div>
  );
}

/** Closes the popup of the enlarged hover preview, if one is open: enlarging another one replaces it. */
let closeEnlargedHover: (() => void) | null = null;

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
  onOpen: (e: Press) => void;
  extras?: ReactNode;
  loading?: boolean;
  children?: ReactNode;
}) {
  const [popup, setPopup] = useState(false);
  const frameless = useContext(FramelessContext);
  const body = loading ? <p className="embed__loading">Loading…</p> : children;
  if (frameless) return <div className="embed__body embed__body--file">{body}</div>;
  return (
    <div className="embed__panel">
      <div className="embed__head">
        <button type="button" className="embed__title" title="Open" onClick={(e) => onOpen(e)}>
          {title}
        </button>
        <span className="embed__type">{type}</span>
        {extras}
        <button
          type="button"
          className="icon-button icon-button--small embed__enlarge"
          title="Enlarge"
          onClick={(e) => {
            if (e.currentTarget.closest('.hover-preview')) {
              closeEnlargedHover?.();
              closeEnlargedHover = () => setPopup(false);
            }
            setPopup(true);
          }}
        >
          <Icon name="expand" size={14} label="Enlarge" />
        </button>
      </div>
      <div className="embed__body">{body}</div>
      {popup && (
        <Popup open titleIcon="cards" title={title} onClose={() => setPopup(false)}>
          <div className="embed__large">{body}</div>
        </Popup>
      )}
    </div>
  );
}

/**
 * `![[library:table/Name]]`: an entry of the library drawn in a tile, a table as a rollable card, every other kind as
 * the body of its library card. An entry inside itself (or inside one it embeds) and embeds nested too deep are not
 * drawn. See docs/ui/Library Links.md#Embeds
 */
function LibraryEmbed({ hit, depth }: { hit: LibraryHit; depth: number }) {
  useLibraryVersion();
  const chain = useContext(LibraryChain);
  const entry = libraryEntryOf(hit.kind, hit.scope, hit.name);
  // A table's title opens the library's own popup (read-only, with an Edit button); a missing entry the plain card.
  const onOpen = () => (entry && hit.kind === 'tables' ? editLibraryEntry(hit) : openLibraryEntry(hit));
  const type = KIND_NOUN[hit.kind];
  if (!entry)
    return (
      <Shell title={hit.name} type={type} onOpen={onOpen}>
        <p className="embed__missing">This entry is no longer in the {hit.scope} library.</p>
      </Shell>
    );
  if (depth >= MAX_DEPTH || chain.includes(chainKey(hit)))
    return (
      <Shell title={hit.name} type={type} onOpen={onOpen}>
        <p className="embed__missing">Embeds inside embeds are not shown further.</p>
      </Shell>
    );
  const body =
    hit.kind === 'tables' ? (
      <LibraryTableCard table={entry as LibraryTable} onOpen={onOpen} />
    ) : (
      <Shell title={hit.name} type={type} onOpen={onOpen}>
        <EntryBody kind={hit.kind} entry={entry} />
      </Shell>
    );
  return (
    <LibraryChain.Provider value={[...chain, chainKey(hit)]}>
      <DepthContext.Provider value={depth + 1}>{body}</DepthContext.Provider>
    </LibraryChain.Provider>
  );
}

/** A library table as the card of the tables view (rollable, nothing editable). */
function LibraryTableCard({ table, onOpen }: { table: LibraryTable; onOpen: () => void }) {
  const tables = useMemo(() => {
    const file: Tables = { type: 'tables', version: 1, name: '', tables: [] } as unknown as Tables;
    return { ...file, tables: [fromLibraryTable(file, table)] };
  }, [table]);
  return (
    <div className="embed__panel embed__panel--card">
      <div
        className="embed__body embed__body--card"
        onClick={(e) => e.target instanceof Element && e.target.closest('.tables__name') && onOpen()}
      >
        <TablesView path="" tables={tables} mode="view" writable={false} onChange={noop} bare />
      </div>
    </div>
  );
}
