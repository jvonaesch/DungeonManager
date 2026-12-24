import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Icon } from '../../icons/Icon';
import { cardKindLabels, type Card, type CardIndex, type CardKind, type TableCard } from '../../types/cardIndex';
import type { RollTable, Tables } from '../../types/tables';
import type { SheetMode } from '../settings/settingsStore';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { displayName } from '../campaign/fs/paths';
import { DRAG_PATHS_TYPE, DRAG_TYPE, draggedPaths } from '../campaign/actions';
import { TitleField } from '../documents/TitleField';
import { useNameField } from '../documents/namedFiles';
import { dropZone, isAfter, type DropZone } from '../party/dropZone';
import { OVER_CARD, useDropHighlight } from '../party/useDropHighlight';
import { MEMBER_DRAG_TYPE, readMemberDrag } from '../party/partyMembers';
import { useFocusNew } from '../stat-sheet/useFocusNew';
import { useCampaign } from '../campaign/campaignStore';
import { listFiles, wikiInsertFor } from '../text/links';
import { TablesView } from '../tables/TablesView';
import { useTableLookup } from '../tables/useTableLookup';
import { globalTableLink, libraryTableLink, resolveTable, tableLinkSource, unlinkTable } from '../tables/tableLinks';
import { tableLinkEntries } from '../tables/tableLinkMenu';
import { LinkedName } from '../library/LinkedName';
import { useDecoupleMissing } from '../library/useDecoupleMissing';
import { toLibraryTable, useTableLibrary } from '../library/tableLibrary';
import { SpellListView } from '../spell-list/SpellListView';
import { useTableFocus } from '../tables/tableFocus';
import {
  TABLE_DRAG_TYPE,
  ROW_DRAG_TYPE,
  markTableMovedOut,
  readTableDrag,
  takeTableMovedOut,
} from '../tables/tableEdits';
import { updateMovedCardLinks, updateTableLinks } from '../documents/references';
import {
  SHEET_SPELL_DRAG_TYPE,
  SPELL_DRAG_TYPE,
  markSheetSpellLink,
  markSpellMovedOut,
  readSheetSpellDrag,
  readSpellDrag,
} from '../spell-list/spellListEdits';
import { openFeatureLibrary, openItemLibrary, openSpellLibrary, openTableLibrary } from '../library/libraryPicker';
import {
  CARD_DRAG_TYPE,
  FEATURE_DRAG_TYPE,
  ITEM_DRAG_TYPE,
  addCard,
  freshId,
  dropCard,
  featureCard,
  itemCard,
  miniSpells,
  miniTables,
  moveCard,
  newCard,
  readCardDrag,
  readFeatureDrag,
  readItemDrag,
  removeCard,
  replaceCard,
  spellCard,
  spellFromMini,
  swapCards,
  tableCard,
  tableFromMini,
  updateCard,
} from './cardEdits';
import { addFileCards, listFolders } from './addFileCards';
import {
  CARD_SORTS,
  isCardViewActive,
  kindsIn,
  noCardView,
  visibleCards,
  type CardSort,
  type CardViewState,
} from './cardFilter';
import { cardLink, markSheetItemLink } from '../items/itemLinks';
import { libraryFallback } from '../library/libraryRef';
import { FeatureCardView, FileCardView, ItemCardView, PictureCardView, StatCardView } from './PlainCards';
import type { PlainCardActions } from './cardMenu';
import '../../styles/stat-sheet.css';
import { droppedAsCopy, moveOrCopy } from '../workspace/dragCopy';
import { SRD_DRAG_TYPE, readSrdDrag } from '../srd/srdDrag';
import { chooseSrdDrop, dropSrdEntry } from '../srd/srdDrop';
import '../../styles/tables.css';
import '../../styles/spell-list.css';
import '../../styles/card-index.css';

/**
 * The view of a card index file (experimental): the whole file is one list of cards of any kind (random tables,
 * spells, features, items, stat sheets), laid out in columns like the Random Tables and Spell List views. Cards are
 * reordered by dragging their head, moved into other card indexes, and dragged between card index, stat sheets,
 * tables files and spell lists. See docs/ui/Card Index View.md
 */
export interface CardIndexViewProps {
  path: string;
  index: CardIndex;
  mode: SheetMode;
  writable: boolean;
  onChange: (next: CardIndex) => void;
  /** Only the cards, without the file's heading and the add buttons (a preview of one card in a text). */
  bare?: boolean;
}

/** Drag types a card accepts besides the cards of a card index (and what they become). */
const FOREIGN_TYPES = [
  SRD_DRAG_TYPE,
  TABLE_DRAG_TYPE,
  SPELL_DRAG_TYPE,
  SHEET_SPELL_DRAG_TYPE,
  FEATURE_DRAG_TYPE,
  ITEM_DRAG_TYPE,
  DRAG_TYPE,
  DRAG_PATHS_TYPE,
  MEMBER_DRAG_TYPE,
];

/** Cards of a card index that were dropped into another card index: the one they came from removes them on drag end. */
const movedOut = new Map<string, { to: string; name: string }>();

export function CardIndexView({ path, index: file, mode, writable, onChange, bare = false }: CardIndexViewProps) {
  const tabEdit = writable && mode === 'edit';
  const live = writable;
  /** Cards switched to edit mode with their own pencil (or because they were just added). */
  const [editing, setEditing] = useState<Set<string>>(() => new Set());
  const [dropping, setDropping] = useDropHighlight();
  const focus = useFocusNew();
  const nameField = useNameField(path);
  const root = useRef<HTMLDivElement>(null);
  // Library picks and file loads are async, so they add to the file as it is by then.
  const latest = useRef(file);
  useEffect(() => {
    latest.current = file;
  }, [file]);

  const setEditingOf = (id: string, on: boolean) =>
    setEditing((all) => {
      const next = new Set(all);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  // A card that was asked for (by a link `[[Index#Card]]`) is shown once it is on screen.
  const asked = useTableFocus((s) => s.pending[path]);
  useEffect(() => {
    if (asked === undefined) return;
    const frame = requestAnimationFrame(() => {
      const id = useTableFocus.getState().take(path);
      const el = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-card-id]') ?? []).find(
        (e) => e.dataset.cardId === id,
      );
      if (!el) return;
      el.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      el.classList.remove('tables__card--shown');
      void el.offsetWidth;
      el.classList.add('tables__card--shown');
    });
    return () => cancelAnimationFrame(frame);
  }, [asked, path, file.cards.length]);

  const put = (next: CardIndex) => onChange(next);
  const addNew = (kind: Exclude<CardKind, 'stat' | 'file' | 'picture'>) => {
    const card = newCard(latest.current, kind);
    focus.request(`card:${card.id}`);
    if (kind === 'feature' || kind === 'item') setEditingOf(card.id, true);
    put(addCard(latest.current, card));
  };
  const addFromLibrary = (kind: 'table' | 'spell' | 'feature' | 'item') => {
    const add = (card: Card) => put(addCard(latest.current, card));
    if (kind === 'table')
      openTableLibrary((entry, scope) =>
        add({
          ...tableCard(latest.current, entry as never),
          link: scope === 'global' ? globalTableLink(entry.name) : libraryTableLink(entry.name),
        }),
      );
    else if (kind === 'spell') openSpellLibrary((entry) => add(spellCard(latest.current, entry)));
    else if (kind === 'item') openItemLibrary((entry) => add(itemCard(latest.current, entry)));
    else openFeatureLibrary((entry) => add(featureCard(latest.current, entry)));
  };

  const acceptsDrag = (e: DragEvent | { dataTransfer: DataTransfer }) => {
    if (!live) return false;
    const types = e.dataTransfer.types;
    // Rows of a table (which also carry their file) belong to the table that shows them.
    if (types.includes(ROW_DRAG_TYPE)) return false;
    return types.includes(CARD_DRAG_TYPE) || FOREIGN_TYPES.some((t) => types.includes(t));
  };

  /**
   * Adds stat cards for stat sheets of the campaign (files dragged from the sidebar, or a party member's sheet) and
   * item cards linked to dragged item files (see Item Links).
   */
  const addSheets = async (paths: string[], at?: number) => {
    const next = await addFileCards(latest.current, paths, at);
    if (next !== latest.current) put(next);
  };

  /** Where the dropped card goes: before or after `onto` (an edge), or at the end. Returns the index to insert at. */
  const slot = (onto?: { id: string; zone: DropZone }) => {
    if (!onto) return undefined;
    const at = latest.current.cards.findIndex((c) => c.id === onto.id);
    return at < 0 ? undefined : at + (onto.zone !== 'swap' && isAfter(onto.zone) ? 1 : 0);
  };

  /** Something dropped on a card (swap in the middle, before / after at the edges) or on the empty space (at the end). */
  const drop = (data: DataTransfer, onto?: { id: string; zone: DropZone }) => {
    const current = latest.current;
    const at = slot(onto);

    // Ctrl / Cmd while dropping copies instead of moving (the source keeps what it has).
    const copying = droppedAsCopy(data);
    // An SRD result: the popup (or the default setting) says what it becomes. Read now, the drag data is gone later.
    const srd = data.types.includes(SRD_DRAG_TYPE) ? readSrdDrag(data.getData(SRD_DRAG_TYPE)) : null;
    if (srd) {
      void (async () => {
        const choice = await chooseSrdDrop(srd);
        if (!choice) return;
        const next = await dropSrdEntry(latest.current, path, srd, choice, at);
        if (next !== latest.current) put(next);
      })();
      return;
    }
    const card = data.types.includes(CARD_DRAG_TYPE) ? readCardDrag(data.getData(CARD_DRAG_TYPE)) : null;
    if (card) {
      if (card.file === path && !copying) {
        if (!onto) return put(moveCard(current, card.card.id, current.cards.length));
        if (onto.zone === 'swap') return put(swapCards(current, card.card.id, onto.id));
        return put(dropCard(current, card.card.id, onto.id, isAfter(onto.zone)));
      }
      // From another card index: moved, not copied (the other index removes it when the drag ends).
      const dragged = card.card;
      const copy: Card =
        dragged.kind === 'table'
          ? tableCard(current, dragged as unknown as RollTable)
          : { ...dragged, id: freshId(current, dragged.kind) };
      if (!copying) movedOut.set(`${card.file}\n${card.card.id}`, { to: path, name: dragged.name.trim() });
      // Copied within this index, the duplicate goes after the card it was dropped on (also on the middle).
      return put(addCard(current, copy, onto?.zone === 'swap' && at !== undefined ? at + 1 : at));
    }

    const table = data.types.includes(TABLE_DRAG_TYPE) ? readTableDrag(data.getData(TABLE_DRAG_TYPE)) : null;
    if (table) {
      // From the library (no file) the table is just copied: nothing to link to or to move out of.
      const copy = tableCard(
        current,
        table.table,
        table.file
          ? {
              path: table.file,
              into: path,
              ref: wikiInsertFor(table.file, listFiles(useCampaign.getState().tree), path),
            }
          : undefined,
      );
      if (!copying && table.file)
        markTableMovedOut({ from: { file: table.file, id: table.table.id }, to: { file: path, id: copy.id } });
      return put(addCard(current, copy, at));
    }

    const sheetSpell = data.types.includes(SHEET_SPELL_DRAG_TYPE)
      ? readSheetSpellDrag(data.getData(SHEET_SPELL_DRAG_TYPE))
      : null;
    if (sheetSpell) {
      const spell = spellCard(current, sheetSpell.spell);
      markSheetSpellLink(sheetSpell.file, sheetSpell.index, {
        file: path,
        spell: spell.id,
        ...libraryFallback(sheetSpell.spell.link),
        sync: true,
      });
      return put(addCard(current, spell, at));
    }
    const spell = data.types.includes(SPELL_DRAG_TYPE) ? readSpellDrag(data.getData(SPELL_DRAG_TYPE)) : null;
    if (spell) {
      const copy = spellCard(current, spell.spell as never);
      const keep = spell.spell.link?.file ? { ...copy, link: spell.spell.link } : copy;
      if (!copying && spell.file) markSpellMovedOut(spell.file, spell.spell.id);
      return put(addCard(current, keep, at));
    }

    const feature = data.types.includes(FEATURE_DRAG_TYPE) ? readFeatureDrag(data.getData(FEATURE_DRAG_TYPE)) : null;
    if (feature) return put(addCard(current, featureCard(current, feature.feature), at));
    const item = data.types.includes(ITEM_DRAG_TYPE) ? readItemDrag(data.getData(ITEM_DRAG_TYPE)) : null;
    if (item) {
      const card = itemCard(current, item.item);
      // A sheet's item is copied here and links to the new card when the drag ends (see Item Links).
      if (item.index !== undefined) markSheetItemLink(item.file, item.index, cardLink(path, card.id));
      return put(addCard(current, card, at));
    }

    const member = data.types.includes(MEMBER_DRAG_TYPE) ? readMemberDrag(data.getData(MEMBER_DRAG_TYPE)) : null;
    if (member?.member.statSheet) return void addSheets([member.member.statSheet], at);
    // Files only (no folders), and not this index itself.
    const folders = new Set(listFolders(useCampaign.getState().tree));
    const paths = draggedPaths(data).filter((p) => p !== path && !folders.has(p));
    if (paths.length) void addSheets(paths, at);
  };

  const cards = file.cards;
  // Search, kind filter and sort only change what is shown; the file keeps its order.
  const [view, setView] = useState<CardViewState>(noCardView);
  const shownCards = useMemo(() => visibleCards(cards, view), [cards, view]);
  const filtering = isCardViewActive(view);
  const kinds = useMemo(() => kindsIn(cards), [cards]);
  const addMenu = (e: { currentTarget: HTMLElement }) => {
    const items: MenuEntry[] = [
      { label: 'Random table', icon: 'table', onSelect: () => addNew('table') },
      { label: 'Spell', icon: 'scroll', onSelect: () => addNew('spell') },
      { label: 'Feature', icon: 'quill', onSelect: () => addNew('feature') },
      { label: 'Item', icon: 'sword', onSelect: () => addNew('item') },
    ];
    openMenu(e.currentTarget, items, 'Add card');
  };
  const libraryMenu = (e: { currentTarget: HTMLElement }) =>
    openMenu(
      e.currentTarget,
      [
        { label: 'Random table…', icon: 'table', onSelect: () => addFromLibrary('table') },
        { label: 'Spell…', icon: 'scroll', onSelect: () => addFromLibrary('spell') },
        { label: 'Feature…', icon: 'quill', onSelect: () => addFromLibrary('feature') },
        { label: 'Item…', icon: 'sword', onSelect: () => addFromLibrary('item') },
      ],
      'Add card from library',
    );

  return (
    <div
      ref={root}
      className={`tables card-index sheet sheet--${tabEdit ? 'edit' : 'view'}${dropping ? ' tables--drop' : ''}`}
      // Capture: the cards stop the event, but moving onto one must still clear the outline of the view.
      onDragOverCapture={(e) => {
        if (acceptsDrag(e)) setDropping(!(e.target instanceof Element && e.target.closest(OVER_CARD)));
      }}
      onDragOver={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === 'copy' ? 'copy' : moveOrCopy(e);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(e) => {
        setDropping(false);
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        drop(e.dataTransfer);
      }}
    >
      {!bare && (
        <header className="tables__top">
          <div>
            <TitleField
              label="Card index name"
              value={file.name}
              fallback={displayName(path)}
              editable={live}
              {...nameField}
              onChange={(name) => onChange({ ...file, name })}
              className="sheet__name"
            />
            <p className="sheet__subtitle text-muted">{cards.length === 1 ? '1 card' : `${cards.length} cards`}</p>
          </div>
        </header>
      )}

      {!bare && cards.length > 1 && (
        <div className="card-index__toolbar" role="search">
          <label className="card-index__search">
            <Icon name="eye" size={14} />
            <input
              type="search"
              className="text-input"
              aria-label="Search cards"
              placeholder="Search cards"
              value={view.query}
              onChange={(e) => setView({ ...view, query: e.target.value })}
            />
          </label>
          {kinds.length > 1 && (
            <div className="card-index__kinds" role="group" aria-label="Filter by kind">
              {kinds.map((kind) => {
                const on = view.kinds.includes(kind);
                return (
                  <button
                    key={kind}
                    type="button"
                    className={`tag card-index__kind${on ? ' card-index__kind--on' : ''}`}
                    aria-pressed={on}
                    onClick={() =>
                      setView({ ...view, kinds: on ? view.kinds.filter((k) => k !== kind) : [...view.kinds, kind] })
                    }
                  >
                    {cardKindLabels[kind]}
                  </button>
                );
              })}
            </div>
          )}
          <label className="card-index__sort">
            <Icon name="sort" size={14} />
            <select
              className="text-input"
              aria-label="Sort cards"
              value={view.sort}
              onChange={(e) => setView({ ...view, sort: e.target.value as CardSort })}
            >
              {CARD_SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {filtering && (
            <>
              <span className="text-muted card-index__count" aria-live="polite">
                {shownCards.length} of {cards.length}
              </span>
              <button type="button" className="text-button" onClick={() => setView(noCardView)}>
                Clear
              </button>
            </>
          )}
        </div>
      )}

      {cards.length === 0 ? (
        <p className="text-muted tables__empty">
          No cards yet.{live ? ' Add one with the buttons below, or drag cards and stat sheets here.' : ''}
        </p>
      ) : shownCards.length === 0 ? (
        <p className="text-muted tables__empty">No card matches the search.</p>
      ) : (
        <ul className="tables__list card-index__list">
          {shownCards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              path={path}
              index={cards.indexOf(card)}
              count={cards.length}
              tabEdit={tabEdit}
              editing={editing.has(card.id)}
              live={live}
              focus={focus}
              acceptsDrag={acceptsDrag}
              onToggleEdit={() => setEditingOf(card.id, !editing.has(card.id))}
              onReplace={(next) => put(next ? replaceCard(latest.current, next) : removeCard(latest.current, card.id))}
              onPatch={(patch) => put(updateCard(latest.current, card.id, patch))}
              onRemove={() => put(removeCard(latest.current, card.id))}
              onMove={(by) => put(moveCard(latest.current, card.id, cards.indexOf(card) + by))}
              onDrop={(data, zone) => drop(data, { id: card.id, zone })}
              onDragEnd={() => {
                const key = `${path}\n${card.id}`;
                const moved = movedOut.get(key);
                const intoTables = takeTableMovedOut(path, card.id);
                movedOut.delete(key);
                if (!moved && !intoTables) return;
                put(removeCard(latest.current, card.id));
                // The links to the card (`[[This index#Card]]`, also in tables entries) follow it into its new file.
                const fs = useCampaign.getState().fs;
                if (!fs) return;
                if (moved) void updateMovedCardLinks(fs, { from: path, ...moved });
                else if (intoTables) void updateTableLinks(fs, intoTables);
              }}
            />
          ))}
        </ul>
      )}

      {live && !bare && (
        <div className="tables__adds">
          <button type="button" className="secondary-button" aria-haspopup="menu" onClick={addMenu}>
            <Icon name="plus" size={16} />
            Add card
          </button>
          <button type="button" className="secondary-button" aria-haspopup="menu" onClick={libraryMenu}>
            <Icon name="book" size={16} />
            Add from library
          </button>
        </div>
      )}
    </div>
  );
}

function CardItem({
  card,
  path,
  index,
  count,
  tabEdit,
  editing,
  live,
  focus,
  acceptsDrag,
  onToggleEdit,
  onReplace,
  onPatch,
  onRemove,
  onMove,
  onDrop,
  onDragEnd,
}: {
  card: Card;
  path: string;
  index: number;
  count: number;
  tabEdit: boolean;
  editing: boolean;
  live: boolean;
  focus: ReturnType<typeof useFocusNew>;
  acceptsDrag: (e: DragEvent) => boolean;
  onToggleEdit: () => void;
  /** The card after an edit by its view, or null when it left the file (removed, or moved into another file). */
  onReplace: (next: Card | null) => void;
  onPatch: (patch: Partial<Card>) => void;
  onRemove: () => void;
  onMove: (by: -1 | 1) => void;
  onDrop: (data: DataTransfer, zone: DropZone) => void;
  onDragEnd: () => void;
}) {
  const [target, setTarget] = useDropHighlight<DropZone>();
  const actions: PlainCardActions = {
    tabEdit,
    editing,
    live,
    path,
    onToggleEdit,
    onRemove,
    onMove,
    first: index === 0,
    last: index === count - 1,
  };
  // Table cards keep files dropped onto their rows for themselves (entries are linked to them).
  // Over the rows of a table card, what the table takes (rows, cards, spells, tables, party members, files: as a link
  // entry or a new entry) has priority over swapping or moving cards; only the head, border and gaps swap.
  const takes = (e: DragEvent) =>
    acceptsDrag(e) &&
    !(card.kind === 'table' && isFileDrag(e) && !e.dataTransfer.types.includes(CARD_DRAG_TYPE)) &&
    !(card.kind === 'table' && overTableRows(e) && tableTakes(e.dataTransfer.types));

  return (
    <li
      className={`card-index__item${target ? ` card-index__item--${target === 'swap' ? 'target' : `drop-${target}`}` : ''}`}
      data-card-kind={card.kind}
      onDragStartCapture={(e) => {
        // Only the head of a card drags the card (rows of a table drag themselves).
        if (!live || !(e.target instanceof Element) || !e.target.matches('.tables__card-head')) return;
        e.dataTransfer.setData(CARD_DRAG_TYPE, JSON.stringify({ file: path, card }));
        e.dataTransfer.effectAllowed = 'copyMove';
      }}
      onDragEndCapture={(e) => {
        if (e.target instanceof Element && e.target.matches('.tables__card-head')) onDragEnd();
      }}
      onDragOverCapture={(e) => {
        if (!takes(e)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = e.dataTransfer.types.includes(CARD_DRAG_TYPE) ? moveOrCopy(e) : 'copy';
        setTarget(dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTarget(false);
      }}
      onDropCapture={(e) => {
        setTarget(false);
        if (!takes(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onDrop(e.dataTransfer, dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
    >
      {card.kind === 'table' && (
        <LinkedTableCard
          path={path}
          card={card}
          mode={tabEdit ? 'edit' : 'view'}
          writable={live}
          onReplace={onReplace}
        />
      )}
      {card.kind === 'spell' && (
        <SpellListView
          path={path}
          lists={miniSpells(card)}
          mode={tabEdit ? 'edit' : 'view'}
          writable={live}
          bare
          onChange={(next) => onReplace(spellFromMini(next, card))}
        />
      )}
      {card.kind === 'feature' && (
        <FeatureCardView
          card={card}
          actions={actions}
          focusRef={focus.ref(`card:${card.id}`)}
          onChange={(patch) => onPatch(patch)}
        />
      )}
      {card.kind === 'item' && (
        <ItemCardView
          card={card}
          actions={actions}
          focusRef={focus.ref(`card:${card.id}`)}
          onChange={(patch) => onPatch(patch)}
        />
      )}
      {card.kind === 'stat' && <StatCardView card={card} actions={actions} />}
      {card.kind === 'file' && <FileCardView card={card} actions={actions} />}
      {card.kind === 'picture' && (
        <PictureCardView
          card={card}
          actions={actions}
          focusRef={focus.ref(`card:${card.id}`)}
          onChange={(patch) => onPatch(patch)}
        />
      )}
    </li>
  );
}

/**
 * A table card: drawn by the Tables view. One linked to a library table that it follows (`link.sync`) shows that
 * table; editing it edits the library entry (and the card's own copy). The library entry being deleted unlinks it, the
 * card keeps its copy. See docs/ui/Library Links.md#Random tables
 */
function LinkedTableCard({
  path,
  card,
  mode,
  writable,
  onReplace,
}: {
  path: string;
  card: TableCard;
  mode: 'view' | 'edit';
  writable: boolean;
  onReplace: (next: Card | null) => void;
}) {
  const lookup = useTableLookup();
  const campaignLoaded = useTableLibrary((s) => s.loaded);
  const shown = useMemo(() => resolveTable(card, lookup), [card, lookup]);
  const apply = (next: TableCard) => onReplace(next);
  useDecoupleMissing(
    [card],
    (link) => tableLinkSource(link, lookup),
    campaignLoaded,
    writable,
    () => onReplace(unlinkTable(card, lookup)),
  );
  const link = card.link;
  const change = (next: Tables) => {
    const edited = tableFromMini(next, shown);
    const source = link?.sync && edited && tableLinkSource(link, lookup);
    if (!edited || !link || !source) return onReplace(tableFromMini(next, card));
    // Written to the library entry (a rename too: the card follows the new name), and kept as the card's own copy.
    const scope = link.global ? 'global' : 'campaign';
    const entry = toLibraryTable(edited as never);
    void useTableLibrary.getState().update(scope, source.name, entry);
    const renamed = { ...link, [link.global ? 'global' : 'library']: entry.name };
    onReplace({ ...edited, link: renamed } as TableCard);
  };
  return (
    <TablesView
      path={path}
      tables={miniTables(shown)}
      mode={mode}
      writable={writable}
      bare
      linkOptions={{
        name: link
          ? (text) => (
              <LinkedName kind="tables" link={link}>
                {text}
              </LinkedName>
            )
          : undefined,
        items: writable ? [...tableLinkEntries(card, lookup, apply)] : [],
        // Saving the card to the library links it to the entry it saved.
        onSaved: writable
          ? (scope) => {
              if (card.link) return;
              const name = shown.name.trim();
              onReplace({ ...card, link: scope === 'global' ? globalTableLink(name) : libraryTableLink(name) });
            }
          : undefined,
      }}
      onChange={change}
    />
  );
}

/** The pointer is over the rows of a table card (not its head, border or the gaps between cards). */
function overTableRows(e: DragEvent): boolean {
  return e.target instanceof Element && !!e.target.closest('.tables__rows, .tables__empty-rows');
}

/** Whether a table card takes the drag over its rows itself (see `TablesView`). */
function tableTakes(types: readonly string[]): boolean {
  return [ROW_DRAG_TYPE, TABLE_DRAG_TYPE, CARD_DRAG_TYPE, SPELL_DRAG_TYPE].some((t) => types.includes(t));
}

/** Whether something from the sidebar or a party member is dragged (anything that stands for files). */
function isFileDrag(e: DragEvent): boolean {
  const types = e.dataTransfer.types;
  return types.includes(DRAG_TYPE) || types.includes(DRAG_PATHS_TYPE) || types.includes(MEMBER_DRAG_TYPE);
}
