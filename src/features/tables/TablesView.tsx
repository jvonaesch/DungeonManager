import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import type { RollTable, Tables } from '../../types/tables';
import type { SheetMode } from '../settings/settingsStore';
import { useRoller } from '../dice/rollerStore';
import { parseNotation } from '../dice/notation';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { confirm } from '../../app/dialogs/confirmStore';
import { dirname, displayName, isMarkdownPath } from '../campaign/fs/paths';
import { useCampaign } from '../campaign/campaignStore';
import { openSrdCreatures } from '../srd/creaturePicker';
import { dataFileLabels, newDataFile } from '../../types/dataFile';
import { draggedPaths, DRAG_TYPE } from '../campaign/actions';
import { loadRemoteTable } from './remoteTable';
import { useTableFocus } from './tableFocus';
import { updateTableLinks } from '../documents/references';
import { useWorkspace, wantsBackgroundTab } from '../workspace/workspaceStore';
import { fileTypeIcon, fileTypeLabel, useFileType } from '../campaign/fileType';
import { useNameField } from '../documents/namedFiles';
import { TitleField } from '../documents/TitleField';
import { dropZone, isAfter, type DropZone } from '../party/dropZone';
import { droppedAsCopy, moveOrCopy } from '../workspace/dragCopy';
import { OVER_CARD, useDropHighlight } from '../party/useDropHighlight';
import { MEMBER_DRAG_TYPE, readMemberDrag } from '../party/partyMembers';
import { CARD_DRAG_TYPE } from '../cards/cardEdits';
import { SPELL_DRAG_TYPE } from '../spell-list/spellListEdits';
import { useFocusNew } from '../stat-sheet/useFocusNew';
import { MAX_REROLLS, diceLabel, diceMismatch, firstRowNumber, rowForRoll, tableDice } from './tableDice';
import { SaveToLibraryButton } from '../library/SaveToLibraryButton';
import { useSaveToLibrary } from '../library/useSaveToLibrary';
import { openTableLibrary } from '../library/libraryPicker';
import { fromLibraryTable, useTableLibrary } from '../library/tableLibrary';
import {
  ROW_DRAG_TYPE,
  addCardRow,
  linkRowToCard,
  readCardRef,
  type CardRef,
  TABLE_DRAG_TYPE,
  addFileRows,
  addRow,
  addTable,
  addTableRow,
  copyTable,
  dropTable,
  insertRows,
  markRowMovedOut,
  addRemoteTableRow,
  linkRowToRemoteTable,
  markTableMovedOut,
  removeMovedTable,
  takeTableMovedOut,
  linkRow,
  linkRowToTable,
  unlinkRow,
  moveRow,
  moveTable,
  newTable,
  placeRow,
  readRowDrag,
  readTableDrag,
  removeRow,
  removeTable,
  rowDropIndex,
  rowDropPlace,
  type RowPlace,
  swapRows,
  swapTables,
  takeRowMovedOut,
  updateRow,
  updateTable,
} from './tableEdits';
import '../../styles/stat-sheet.css';
import '../../styles/tables.css';

/**
 * The view of a random tables file: roll tables as cards. A table is rolled with one die that has as many
 * sides as the table has rows, or with dice of its own, and the rolled row is highlighted. Each card has its own
 * pencil for edit mode; rows are added with the plus that shows when hovering the edge between two rows (or below the
 * last one), or before / after a row from its context menu, and are reordered or moved into other tables by dragging.
 * Tables are added with the plus button at the bottom and reordered by dragging their head.
 * See docs/ui/Random Tables View.md
 */
export interface TablesViewProps {
  path: string;
  tables: Tables;
  mode: SheetMode;
  writable: boolean;
  onChange: (next: Tables) => void;
  /** Only the cards, without the file's heading and the add buttons (a preview of one table in a text). */
  bare?: boolean;
}

/** What a new file linked from an entry's context menu is: a blank file or a stat sheet from the SRD. */
type LinkKind = 'statSheet' | 'srd' | 'initiative' | 'party';

/** The *New file for entry* submenu of an entry's context menu (only for entries without a file). */
const linkItems: { kind: LinkKind; label: string; icon: IconName }[] = [
  { kind: 'statSheet', label: 'New Stat Sheet', icon: 'user' },
  { kind: 'srd', label: 'New Stat Sheet from SRD…', icon: 'book' },
  { kind: 'initiative', label: 'New Initiative', icon: 'hourglass' },
  { kind: 'party', label: 'New Party', icon: 'users' },
];

/** The last roll on a table: the total from the dice popup and the row it landed on. */
interface Rolled {
  total: number;
  index: number;
}

export function TablesView({ path, tables: file, mode, writable, onChange, bare = false }: TablesViewProps) {
  const tabEdit = writable && mode === 'edit';
  const live = writable;
  /** Tables switched to edit mode with their own pencil (or because a row or the table was just added). */
  const [editing, setEditing] = useState<Set<string>>(() => new Set());
  const [dropping, setDropping] = useDropHighlight();
  const [rolled, setRolled] = useState<Record<string, Rolled>>({});
  const focus = useFocusNew();
  const root = useRef<HTMLDivElement>(null);
  /** The row or table that was just added: it opens for typing as soon as it appears. */
  const [fresh, setFresh] = useState<string | null>(null);
  const nameField = useNameField(path);
  const title = file.name.trim() || displayName(path);

  // Creating a file to link is async, so the link is made on the file as it is by then.
  const latest = useRef(file);
  useEffect(() => {
    latest.current = file;
  }, [file]);
  const link = (tableId: string, rowId: string, linked: string) =>
    onChange(linkRow(latest.current, tableId, rowId, linked, displayName(linked)));

  /**
   * Creates a stat sheet, initiative or party next to the tables file, named after the entry, links the entry to
   * it and opens it (stat sheets in edit mode, like new sheets from the sidebar). From the SRD, the creature's
   * name is used. See docs/ui/Random Tables View.md#File entries
   */
  const createLinked = async (table: RollTable, rowId: string, kind: LinkKind) => {
    const folder = dirname(path);
    if (kind === 'srd') {
      openSrdCreatures({ target: 'file', parent: folder, onCreated: (created) => link(table.id, rowId, created) });
      return;
    }
    const text = table.rows.find((r) => r.id === rowId)?.text.trim();
    const name = text || `New ${dataFileLabels[kind]}`;
    const created = await useCampaign.getState().createFileWith(folder, name, newDataFile(kind, name));
    if (!created) return;
    link(table.id, rowId, created);
    useWorkspace.getState().openFile(created, kind === 'statSheet' ? { mode: 'edit', newTab: true } : { newTab: true });
  };

  const setEditingOf = (id: string, on: boolean) =>
    setEditing((all) => {
      const next = new Set(all);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Forgets the last roll of a table (also when its rows change, since the numbers would point elsewhere). */
  const clearRoll = (id: string) =>
    setRolled((all) => {
      const rest = { ...all };
      delete rest[id];
      return rest;
    });

  /**
   * Rolls on a table. Entries that stand for another table are not rolled on; their name shows that table and their
   * table icon shows it and rolls on it.
   */
  const roll = (table: RollTable, from = title) => {
    const rollDice = tableDice(table);
    if (!rollDice) return;
    const name = table.name.trim() || 'Table';
    let rerolls = 0;
    useRoller.getState().openRoller(
      rollDice,
      `${from} · ${name}`,
      Object.assign(
        (total: number) => {
          const roller = useRoller.getState();
          // A total without a row is rolled again (unless the popup was closed or it keeps missing).
          const index = rowForRoll(table, total, !roller.open || rerolls >= MAX_REROLLS ? true : undefined);
          if (index === null) {
            rerolls += 1;
            setTimeout(() => useRoller.getState().reroll(), 0);
            return;
          }
          setRolled((all) => ({ ...all, [table.id]: { total, index } }));
        },
        { target: `Row highlighted in ${name}` },
      ),
    );
  };

  /** Scrolls a table's card into the middle of the tab, focuses it and lets it flash briefly. */
  const showTable = (id: string) => {
    const card = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-table-id]') ?? []).find(
      (el) => el.dataset.tableId === id,
    );
    if (!card) return;
    card.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    card.focus({ preventScroll: true });
    card.classList.remove('tables__card--shown');
    // Restarts the animation when the same card is shown twice in a row.
    void card.offsetWidth;
    card.classList.add('tables__card--shown');
  };

  // A table of this file that was asked for (by a link in this or another file) is shown once it is on screen.
  const asked = useTableFocus((s) => s.pending[path]);
  useEffect(() => {
    if (asked === undefined) return;
    const frame = requestAnimationFrame(() => {
      const id = useTableFocus.getState().take(path);
      if (id !== null) showTable(id);
    });
    return () => cancelAnimationFrame(frame);
  }, [asked, path, file.tables.length]);

  /**
   * Shows the table an entry stands for: its tab is activated (opened when it is another file) and the card is
   * centered and focused. From the entry's table icon (`rollIt`) it is rolled on too.
   */
  const jumpToTable = (id: string, rollIt: boolean, other?: string) => {
    const target = other ?? path;
    useTableFocus.getState().request(target, id);
    useWorkspace.getState().openFile(target, { newTab: true });
    if (!rollIt) return;
    if (other) void loadRemoteTable(other, id).then((found) => found && roll(found.table, found.title));
    else {
      const table = latest.current.tables.find((t) => t.id === id);
      if (table) roll(table);
    }
  };

  const insertRow = (table: RollTable, index: number) => {
    const result = addRow(file, table.id, index);
    focus.request(result.rowId);
    setFresh(result.rowId);
    setEditingOf(table.id, true);
    // Row numbers move, so an old highlight would point at the wrong row.
    clearRoll(table.id);
    onChange(result.file);
  };

  const addNewTable = () => {
    const table = newTable(file);
    focus.request(table.id);
    setFresh(table.id);
    setEditingOf(table.id, true);
    onChange(addTable(file, table));
  };

  /** Adds a copy of a table from the campaign or global library at the end. */
  const addFromLibrary = () =>
    openTableLibrary((entry) => {
      const table = fromLibraryTable(file, entry);
      onChange(addTable(file, table));
    });

  const acceptsDrag = (e: DragEvent) => live && e.dataTransfer.types.includes(TABLE_DRAG_TYPE);
  /** Files dragged from the sidebar (or a tab) become entries of the table they are dropped on, not of the file. */
  const acceptsFiles = (e: DragEvent) => live && e.dataTransfer.types.includes(DRAG_TYPE);
  const dropFiles = (table: RollTable, data: DataTransfer, place: RowPlace) => {
    const paths = draggedPaths(data).filter((p) => p !== path);
    if (!paths.length) return;
    clearRoll(table.id);
    // Dropped onto an entry that has no file yet, the file is linked to that entry instead of added as a new one.
    const target = 'swap' in place ? table.rows[place.swap] : undefined;
    if (target && !target.file && !target.table) {
      // Several files: the first is linked to the entry, the others follow it as new entries.
      const linked = linkRow(file, table.id, target.id, paths[0], displayName(paths[0]));
      const rest = paths.slice(1);
      const at = 'swap' in place ? place.swap + 1 : 0;
      return onChange(rest.length ? addFileRows(linked, table.id, rest, displayName, at) : linked);
    }
    onChange(addFileRows(file, table.id, paths, displayName, 'swap' in place ? place.swap : place.gap));
  };
  /** A party member card dropped onto an entry without a link: the entry is linked to the member's stat sheet. */
  const dropMember = (table: RollTable, data: DataTransfer, place: RowPlace) => {
    const sheet = readMemberDrag(data.getData(MEMBER_DRAG_TYPE))?.member.statSheet;
    const target = 'swap' in place ? table.rows[place.swap] : undefined;
    if (!sheet || !target || target.file || target.table) return;
    clearRoll(table.id);
    link(table.id, target.id, sheet);
  };
  /**
   * A card of a card index (or a spell of a spell list) dropped onto the rows: linked to a plain entry, else a new
   * entry. Clicking the entry opens the file and focuses the card.
   */
  const dropCard = (table: RollTable, data: DataTransfer, place: RowPlace) => {
    const ref = readCardDrag(data);
    if (!ref) return;
    clearRoll(table.id);
    const target = 'swap' in place ? table.rows[place.swap] : undefined;
    if (target && !target.file && !target.table) return onChange(linkRowToCard(file, table.id, target.id, ref));
    onChange(addCardRow(file, table.id, ref, 'swap' in place ? place.swap : place.gap));
  };
  /** A row dropped into a gap of a table: moved within this file, or moved here from another tables file. */
  const dropRow = (table: RollTable, data: DataTransfer, place: RowPlace) => {
    const dragged = readRowDrag(data.getData(ROW_DRAG_TYPE));
    if (!dragged) return;
    clearRoll(table.id);
    if (dragged.file === path && droppedAsCopy(data)) {
      // Ctrl / Cmd: a copy of the row goes into the gap (next to the row it was dropped on) and the original stays.
      return onChange(insertRows(file, table.id, [dragged.row], 'swap' in place ? place.swap + 1 : place.gap));
    }
    if (dragged.file === path) {
      clearRoll(dragged.table);
      // Dropped on the middle of another row the two swap places; near an edge the row goes into that gap.
      if ('swap' in place) return onChange(swapRows(file, dragged.row.id, table.rows[place.swap].id));
      return onChange(placeRow(file, dragged.row.id, table.id, place.gap));
    }
    const at = 'swap' in place ? place.swap : place.gap;
    const onto = 'swap' in place ? table.rows[place.swap] : undefined;
    const copy = droppedAsCopy(data);
    // An entry of a card keeps its card: it is added as a copy, whatever it is dropped on.
    if (dragged.row.file && dragged.row.card) return onChange(insertRows(file, table.id, [dragged.row], at));
    if (dragged.row.file && onto && !onto.file && !onto.table) return link(table.id, onto.id, dragged.row.file);
    // A linked entry from another file counts as dropping the linked file: it adds a link and stays where it was.
    if (dragged.row.file) return onChange(addFileRows(file, table.id, [dragged.row.file], displayName, at));
    // From another file there is nothing to swap with, so the row goes in front of the one it was dropped on.
    onChange(insertRows(file, table.id, [dragged.row], at));
    // The file it came from removes it when the drag ends (not when Ctrl / Cmd asked for a copy).
    if (!copy) markRowMovedOut(dragged.file, dragged.row.id);
  };
  /** The drag of a row ended: if it was dropped into another tables file it leaves this one (`latest` above). */
  const rowDragEnded = (tableId: string, rowId: string) => {
    if (!takeRowMovedOut(path, rowId)) return;
    clearRoll(tableId);
    onChange(removeRow(latest.current, tableId, rowId));
  };
  /** The drag of a card ended: if it was dropped into another tables file it leaves this one (`latest` above). */
  const tableDragEnded = (tableId: string) => {
    const move = takeTableMovedOut(path, tableId);
    if (!move) return;
    clearRoll(tableId);
    onChange(removeMovedTable(latest.current, path, move));
    const fs = useCampaign.getState().fs;
    if (fs) void updateTableLinks(fs, move, path);
  };
  /**
   * A card dropped on the rows of another card of this file becomes an entry of it that is rolled on with it. From
   * another file the table is copied in instead, as a card.
   */
  const dropAsEntry = (table: RollTable, data: DataTransfer, place: RowPlace) => {
    const dragged = readTableDrag(data.getData(TABLE_DRAG_TYPE));
    if (!dragged) return;
    clearRoll(table.id);
    // From another file the table stays where it is and the entry links to it there.
    if (dragged.file !== path) {
      const remote = { file: dragged.file, id: dragged.table.id, name: dragged.table.name };
      if ('swap' in place) return onChange(linkRowToRemoteTable(file, table.id, table.rows[place.swap].id, remote));
      return onChange(addRemoteTableRow(file, table.id, remote, place.gap));
    }
    // Dropped onto an entry that is not linked yet, the table is linked to that entry instead of added as a new one.
    if ('swap' in place) return onChange(linkRowToTable(file, table.id, table.rows[place.swap].id, dragged.table.id));
    onChange(addTableRow(file, table.id, dragged.table.id, place.gap));
  };
  /** A card dropped on a card: swap (middle) or before / after it (edges); from another file it is copied in. */
  const drop = (data: DataTransfer, onto?: { id: string; zone: DropZone }) => {
    const dragged = readTableDrag(data.getData(TABLE_DRAG_TYPE));
    if (!dragged) return;
    if (dragged.file !== path) {
      const copy = copyTable(file, dragged.table, { path: dragged.file, into: path });
      const added = addTable(file, copy);
      // The file it came from removes it when the drag ends, so the table is moved, not copied; entries that
      // stood for it follow it.
      // (With Ctrl / Cmd it stays there: a copy.)
      if (!droppedAsCopy(data))
        markTableMovedOut({ from: { file: dragged.file, id: dragged.table.id }, to: { file: path, id: copy.id } });
      if (!onto) return onChange(added);
      return onChange(dropTable(added, copy.id, onto.id, onto.zone !== 'swap' && isAfter(onto.zone)));
    }
    if (droppedAsCopy(data)) {
      // Ctrl / Cmd within the file: a duplicate next to the card it was dropped on, or at the end.
      const dup = copyTable(file, dragged.table);
      const added = addTable(file, dup);
      if (!onto) return onChange(added);
      return onChange(dropTable(added, dup.id, onto.id, onto.zone === 'swap' || isAfter(onto.zone)));
    }
    if (!onto) return onChange(moveTable(file, dragged.table.id, file.tables.length));
    if (onto.zone === 'swap') return onChange(swapTables(file, dragged.table.id, onto.id));
    onChange(dropTable(file, dragged.table.id, onto.id, isAfter(onto.zone)));
  };

  return (
    <div
      ref={root}
      className={`tables sheet sheet--${tabEdit ? 'edit' : 'view'}${dropping ? ' tables--drop' : ''}`}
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
              label="Random tables name"
              value={file.name}
              fallback={displayName(path)}
              editable={live}
              {...nameField}
              onChange={(name) => onChange({ ...file, name })}
              className="sheet__name"
            />
            <p className="sheet__subtitle text-muted">
              {file.tables.length === 1 ? '1 table' : `${file.tables.length} tables`}
            </p>
          </div>
        </header>
      )}

      {file.tables.length === 0 ? (
        <p className="text-muted tables__empty">No tables yet.{live ? ' Add one with the plus button below.' : ''}</p>
      ) : (
        <ul className="tables__list">
          {file.tables.map((table) => (
            <TableCard
              key={table.id}
              table={table}
              filePath={path}
              tabEdit={tabEdit}
              editing={editing.has(table.id)}
              live={live}
              rolled={rolled[table.id]}
              onJumpTable={jumpToTable}
              focusRef={focus.ref}
              fresh={fresh}
              onSettled={(id) => setFresh((now) => (now === id ? null : now))}
              onToggleEdit={() => setEditingOf(table.id, !editing.has(table.id))}
              onRoll={() => roll(table)}
              onClearRoll={() => clearRoll(table.id)}
              onRename={(name) => onChange(updateTable(file, table.id, { name }))}
              onDice={(patch) => {
                clearRoll(table.id);
                onChange(updateTable(file, table.id, patch));
              }}
              onRemove={async () => {
                const ok =
                  table.rows.length === 0 ||
                  (await confirm({
                    title: 'Remove table?',
                    message: `This removes "${table.name.trim() || 'Untitled table'}" and its ${table.rows.length} rows from the file.`,
                    confirmLabel: 'Remove',
                    danger: true,
                  }));
                if (ok) onChange(removeTable(file, table.id));
              }}
              onInsertRow={(index) => insertRow(table, index)}
              onCreateLinked={(rowId, kind) => void createLinked(table, rowId, kind)}
              onRowText={(rowId, text) => onChange(updateRow(file, table.id, rowId, text))}
              onMoveRow={(rowId, by) => {
                clearRoll(table.id);
                onChange(moveRow(file, table.id, rowId, by));
              }}
              onRemoveRow={(rowId) => {
                clearRoll(table.id);
                onChange(removeRow(file, table.id, rowId));
              }}
              onUnlinkRow={(rowId) => {
                const row = table.rows.find((r) => r.id === rowId);
                if (row?.file || row?.table)
                  onChange(unlinkRow(file, table.id, rowId, row.file ? displayName(row.file) : ''));
              }}
              onDropTable={(data, zone) => drop(data, { id: table.id, zone })}
              onDropTableAsEntry={(data, place) => dropAsEntry(table, data, place)}
              onDropMember={(data, place) => dropMember(table, data, place)}
              onDropCard={(data, place) => dropCard(table, data, place)}
              acceptsDrag={acceptsDrag}
              acceptsFiles={acceptsFiles}
              onDropFiles={(data, place) => dropFiles(table, data, place)}
              onDropRow={(data, place) => dropRow(table, data, place)}
              onRowDragEnd={(rowId) => rowDragEnded(table.id, rowId)}
              onTableDragEnd={() => tableDragEnded(table.id)}
            />
          ))}
        </ul>
      )}

      {live && !bare && (
        <div className="tables__adds">
          <button type="button" className="secondary-button" onClick={addNewTable}>
            <Icon name="plus" size={16} />
            Add table
          </button>
          <button type="button" className="secondary-button" onClick={addFromLibrary}>
            <Icon name="book" size={16} />
            Add from library
          </button>
        </div>
      )}
    </div>
  );
}

/** The icon of a linked entry's file type at the right end of its row (under the remove × in edit mode). */
function RowFileIcon({ path }: { path: string }) {
  const type = useFileType(path);
  return (
    <span className="tables__row-file-icon" title={isMarkdownPath(path) ? 'Text' : fileTypeLabel(type)}>
      <Icon name={isMarkdownPath(path) ? 'text' : fileTypeIcon(type)} size={14} />
    </span>
  );
}

/** Whether the element is something typed in (an input or text area), where mouse selection must not start a drag. */
function isTextField(el: EventTarget): boolean {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

function TableCard({
  table,
  filePath,
  tabEdit,
  editing,
  live,
  rolled,
  onJumpTable,
  focusRef,
  fresh,
  onSettled,
  onToggleEdit,
  onRoll,
  onClearRoll,
  onRename,
  onDice,
  onRemove,
  onInsertRow,
  onCreateLinked,
  onRowText,
  onMoveRow,
  onRemoveRow,
  onUnlinkRow,
  onDropTable,
  onDropTableAsEntry,
  onDropMember,
  acceptsDrag,
  acceptsFiles,
  onDropCard,
  onDropFiles,
  onDropRow,
  onRowDragEnd,
  onTableDragEnd,
}: {
  table: RollTable;
  filePath: string;
  tabEdit: boolean;
  editing: boolean;
  live: boolean;
  rolled?: Rolled;
  /** Scrolls the card of the table an entry stands for into the middle of the tab, and rolls on it if asked. */
  onJumpTable: (id: string, rollIt: boolean, file?: string) => void;
  focusRef: (key: string) => (el: HTMLInputElement | null) => void;
  fresh: string | null;
  onSettled: (id: string) => void;
  onToggleEdit: () => void;
  onRoll: () => void;
  onClearRoll: () => void;
  onRename: (name: string) => void;
  onDice: (patch: Pick<RollTable, 'dice' | 'outOfRange'>) => void;
  onRemove: () => void;
  onInsertRow: (index: number) => void;
  onCreateLinked: (rowId: string, kind: LinkKind) => void;
  onRowText: (rowId: string, text: string) => void;
  onMoveRow: (rowId: string, by: -1 | 1) => void;
  onRemoveRow: (rowId: string) => void;
  onUnlinkRow: (rowId: string) => void;
  onDropTable: (data: DataTransfer, zone: DropZone) => void;
  onDropTableAsEntry: (data: DataTransfer, place: RowPlace) => void;
  onDropMember: (data: DataTransfer, place: RowPlace) => void;
  acceptsDrag: (e: DragEvent) => boolean;
  acceptsFiles: (e: DragEvent) => boolean;
  onDropCard: (data: DataTransfer, place: RowPlace) => void;
  onDropFiles: (data: DataTransfer, place: RowPlace) => void;
  onDropRow: (data: DataTransfer, place: RowPlace) => void;
  onRowDragEnd: (rowId: string) => void;
  /** The drag of this card ended (it may have been moved into another tables file). */
  onTableDragEnd: () => void;
}) {
  const edit = tabEdit || (live && editing);
  const [target, setTarget] = useDropHighlight<DropZone>();
  const [fileTarget, setFileTarget] = useDropHighlight();
  /** Where a dragged row or file would land: a gap between rows (0 = above the first row), or on a row to swap. */
  const [gap, setGap] = useDropHighlight<RowPlace>();
  /** A name or row is being typed in: its element is not draggable meanwhile, so text can be selected with the mouse. */
  const [naming, setNaming] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  /** A file entry whose label is being edited in view mode (opened by clicking next to the link). */
  const [linkEdit, setLinkEdit] = useState<string | null>(null);
  const rowList = useRef<HTMLOListElement>(null);
  /** This card is the one being dragged: it can't become an entry of itself. */
  const draggingSelf = useRef(false);
  const name = table.name.trim() || 'Untitled table';
  const sides = table.rows.length;
  const canRoll = !!tableDice(table);
  const label = diceLabel(table);
  const first = firstRowNumber(table);
  const mismatch = edit ? diceMismatch(table) : null;

  const library = useSaveToLibrary(table, useTableLibrary);
  /** The options of the `...` button; a right click on the card shows them too, followed by the library entries. */
  const optionItems = (): MenuEntry[] => [
    ...(tabEdit
      ? []
      : [
          {
            label: editing ? 'Done editing' : 'Edit',
            icon: editing ? ('check' as const) : ('pencil' as const),
            onSelect: onToggleEdit,
          },
        ]),
    { label: 'Remove table', icon: 'trash' as const, danger: true, onSelect: onRemove },
  ];

  const carriesRow = (e: DragEvent) => live && e.dataTransfer.types.includes(ROW_DRAG_TYPE);
  /** The pointer is over the rows of this card (not its head or border) while a card of another table is dragged. */
  const overRows = (e: DragEvent) =>
    e.target instanceof Element && !!e.target.closest('.tables__rows, .tables__empty-rows') && !draggingSelf.current;
  const rowRects = () => Array.from(rowList.current?.children ?? [], (el) => el.getBoundingClientRect());
  const gapAt = (y: number) => rowDropIndex(rowRects(), y);
  /** Rows swap with the one under the pointer; files only land on entries that have no file yet, else in a gap. */
  const placeAt = (e: DragEvent): RowPlace => {
    if (carriesRow(e)) return rowDropPlace(rowRects(), e.clientY);
    const place = rowDropPlace(rowRects(), e.clientY);
    const row = 'swap' in place ? table.rows[place.swap] : undefined;
    return row && !row.file && !row.table ? place : { gap: gapAt(e.clientY) };
  };

  /** A member card is only taken by an entry without a link (and with a sheet to link to). */
  const carriesMember = (e: DragEvent) => live && e.dataTransfer.types.includes(MEMBER_DRAG_TYPE);
  /** Cards of a card index and spells of a spell list (a table card also carries its table and is handled as a table). */
  const carriesCard = (e: DragEvent) => {
    const types = e.dataTransfer.types;
    return (
      live && !types.includes(TABLE_DRAG_TYPE) && (types.includes(CARD_DRAG_TYPE) || types.includes(SPELL_DRAG_TYPE))
    );
  };
  const unlinkedAt = (e: DragEvent): RowPlace | null => {
    const place = rowDropPlace(rowRects(), e.clientY);
    const row = 'swap' in place ? table.rows[place.swap] : undefined;
    return row && !row.file && !row.table ? place : null;
  };

  const rowMenu = (e: { preventDefault: () => void; clientX: number; clientY: number }, i: number) => {
    if (!live) return;
    e.preventDefault();
    openMenu(
      { x: e.clientX, y: e.clientY },
      [
        { label: 'Add row before', icon: 'row-add-before', onSelect: () => onInsertRow(i) },
        { label: 'Add row after', icon: 'row-add-after', onSelect: () => onInsertRow(i + 1) },
        'separator',
        // Entries without a file can get a new one, linked right away.
        ...(table.rows[i].file || table.rows[i].table
          ? []
          : [
              {
                label: 'New file for entry',
                icon: 'file-plus' as const,
                submenu: linkItems.map((item) => ({
                  label: item.label,
                  icon: item.icon,
                  onSelect: () => onCreateLinked(table.rows[i].id, item.kind),
                })),
              },
              'separator' as const,
            ]),
        ...(table.rows[i].file || table.rows[i].table
          ? [
              {
                label: table.rows[i].file ? 'Unlink file' : 'Unlink table',
                icon: 'link' as const,
                onSelect: () => onUnlinkRow(table.rows[i].id),
              },
              'separator' as const,
            ]
          : []),
        ...(i > 0
          ? [{ label: 'Move row up', icon: 'chevron-up' as const, onSelect: () => onMoveRow(table.rows[i].id, -1) }]
          : []),
        ...(i < sides - 1
          ? [{ label: 'Move row down', icon: 'chevron-down' as const, onSelect: () => onMoveRow(table.rows[i].id, 1) }]
          : []),
        { label: 'Remove row', icon: 'trash', danger: true, onSelect: () => onRemoveRow(table.rows[i].id) },
      ],
      'Row options',
    );
  };

  const dropClass = (i: number) =>
    !gap
      ? ''
      : 'swap' in gap
        ? gap.swap === i
          ? ' tables__row--swap'
          : ''
        : gap.gap === i
          ? ' tables__row--drop-before'
          : gap.gap === sides && i === sides - 1
            ? ' tables__row--drop-after'
            : '';

  return (
    <li
      className={`card tables__card${fileTarget || (gap && sides === 0) ? ' tables__card--files' : ''}${target ? ` tables__card--${target === 'swap' ? 'target' : `drop-${target}`}` : ''}`}
      aria-label={name}
      data-table-id={table.id}
      tabIndex={-1}
      onContextMenu={(e) => {
        // Rows open their own menu (and prevent the default first).
        if (!live || e.defaultPrevented || isTextField(e.target)) return;
        e.preventDefault();
        openMenu({ x: e.clientX, y: e.clientY }, [...optionItems(), 'separator', ...library.items], `${name} options`);
      }}
      onDragOver={(e) => {
        // Rows and files land in the gap under the pointer (a row also carries its file, so it comes first).
        if (carriesRow(e) || acceptsFiles(e)) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = carriesRow(e) && e.dataTransfer.effectAllowed !== 'copy' ? moveOrCopy(e) : 'copy';
          setGap(placeAt(e));
          return;
        }
        if ((carriesMember(e) || carriesCard(e)) && overRows(e)) {
          const place = unlinkedAt(e);
          if (!place && carriesCard(e)) {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
            return setGap({ gap: gapAt(e.clientY) });
          }
          if (!place) return setGap(false);
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
          return setGap(place);
        }
        if (!acceptsDrag(e)) return;
        // A table over the rows of another table would become an entry of it; elsewhere it is moved or swapped.
        if (overRows(e)) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
          setTarget(false);
          // Over the middle of an entry without a link, the table would be linked to it.
          setGap(unlinkedAt(e) ?? { gap: gapAt(e.clientY) });
          return;
        }
        setGap(false);
        setTarget(dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setTarget(false);
          setFileTarget(false);
          setGap(false);
        }
      }}
      onDrop={(e) => {
        setTarget(false);
        setFileTarget(false);
        setGap(false);
        if (carriesRow(e)) {
          e.preventDefault();
          e.stopPropagation();
          onDropRow(e.dataTransfer, placeAt(e));
          return;
        }
        if (acceptsFiles(e)) {
          e.preventDefault();
          e.stopPropagation();
          onDropFiles(e.dataTransfer, placeAt(e));
          return;
        }
        if (carriesCard(e) && overRows(e)) {
          e.preventDefault();
          e.stopPropagation();
          onDropCard(e.dataTransfer, unlinkedAt(e) ?? { gap: gapAt(e.clientY) });
          return;
        }
        if (carriesMember(e) && overRows(e)) {
          const place = unlinkedAt(e);
          if (!place) return;
          e.preventDefault();
          e.stopPropagation();
          onDropMember(e.dataTransfer, place);
          return;
        }
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (overRows(e)) return onDropTableAsEntry(e.dataTransfer, unlinkedAt(e) ?? { gap: gapAt(e.clientY) });
        onDropTable(e.dataTransfer, dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
    >
      <header
        className="tables__card-head"
        draggable={live && !naming}
        onFocus={(e) => isTextField(e.target) && setNaming(true)}
        onBlur={() => setNaming(false)}
        title={live ? 'Drag to reorder, or into another random tables file' : undefined}
        onDragStart={(e) => {
          draggingSelf.current = true;
          e.dataTransfer.setData(TABLE_DRAG_TYPE, JSON.stringify({ file: filePath, table }));
          e.dataTransfer.effectAllowed = 'copyMove';
        }}
        onDragEnd={() => {
          draggingSelf.current = false;
          onTableDragEnd();
        }}
      >
        {live ? (
          // Click the name to rename it where it is written, like a document title.
          <TitleField
            as="h3"
            label="Table name"
            value={table.name}
            fallback={name}
            editable
            multiline
            startEditing={fresh === table.id}
            inputRef={focusRef(table.id)}
            onChange={onRename}
            // A removed input fires no blur, so the end of editing resets the drag state itself.
            onCommit={() => {
              setNaming(false);
              onSettled(table.id);
            }}
            // Enter in the name of an empty table adds its first row (edit mode).
            onEnter={() => edit && sides === 0 && onInsertRow(0)}
            className="card__title tables__name"
          />
        ) : (
          <h3 className="card__title tables__name">{name}</h3>
        )}
        <SaveToLibraryButton entry={table} library={useTableLibrary} noun="table" />
        {edit ? (
          <DieField table={table} name={name} onDice={onDice} />
        ) : (
          <button
            type="button"
            className="secondary-button tables__roll"
            disabled={!canRoll}
            title={
              canRoll
                ? `Roll ${label} on ${name}`
                : table.dice
                  ? 'Add a row to roll on this table'
                  : 'Add at least two rows to roll on this table'
            }
            onClick={onRoll}
          >
            <Icon name="d20" size={14} />
            {label}
          </button>
        )}
        {mismatch && <DiceWarning table={table} name={name} mismatch={mismatch} onDice={onDice} />}
        {live && (
          <button
            type="button"
            className="icon-button icon-button--small tables__more"
            title="Table options"
            aria-haspopup="menu"
            onClick={(e) => openMenu(e.currentTarget, optionItems(), `${name} options`)}
          >
            <Icon name="more" size={14} label={`${name} actions`} />
          </button>
        )}
      </header>

      {rolled && (
        <p className="tables__result" role="status">
          <span>
            Rolled <strong className="num-value">{rolled.total}</strong>
            {rolled.total !== first + rolled.index && <> (row {first + rolled.index})</>}
          </span>
          <button type="button" className="text-button" onClick={onClearRoll}>
            Clear
          </button>
        </p>
      )}

      {sides === 0 ? (
        <p className="text-muted tables__empty-rows">
          No rows yet.{live ? ' Add one with the plus below, press Enter in the name, or drop an entry here.' : ''}
        </p>
      ) : (
        <ol ref={rowList} className="tables__rows" aria-label={`Rows of ${name}`}>
          {table.rows.map((row, i) => (
            <li
              key={row.id}
              className={`tables__row${rolled?.index === i ? ' tables__row--rolled' : ''}${dropClass(i)}`}
              aria-current={rolled?.index === i ? 'true' : undefined}
              onContextMenu={(e) => rowMenu(e, i)}
              draggable={live && typing !== row.id}
              onFocus={(e) => isTextField(e.target) && setTyping(row.id)}
              onBlur={() => setTyping(null)}
              title={
                row.file
                  ? `${row.file} · drag to reorder, into another table or into an initiative or party`
                  : live
                    ? 'Drag to reorder or into another table'
                    : undefined
              }
              onDragStart={(e) => {
                if (live)
                  e.dataTransfer.setData(ROW_DRAG_TYPE, JSON.stringify({ file: filePath, table: table.id, row }));
                if (row.file) e.dataTransfer.setData(DRAG_TYPE, row.file);
                // File entries stay "copy" so a sidebar folder never moves the file they stand for.
                e.dataTransfer.effectAllowed = row.file ? 'copy' : 'move';
              }}
              onDragEnd={() => onRowDragEnd(row.id)}
            >
              {edit && i > 0 && (
                <RowGap
                  label={`Add a row between rows ${first + i - 1} and ${first + i}`}
                  onAdd={() => onInsertRow(i)}
                />
              )}
              <span className="tables__row-number num-value">{first + i}</span>
              {row.table && !row.file && !edit && linkEdit !== row.id ? (
                // Like a linked file: a click on the name shows the table; a click to its right edits the label.
                <span className="tables__row-text tables__row-linkcell" onClick={() => live && setLinkEdit(row.id)}>
                  <button
                    type="button"
                    className="tables__row-link"
                    title={row.tableFile ? `Open ${row.tableFile}` : 'Show this table'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onJumpTable(row.table!, false, row.tableFile);
                    }}
                  >
                    {row.text || '(table)'}
                  </button>
                </span>
              ) : row.file && !edit && linkEdit !== row.id ? (
                // A click on the link opens the file; a click on the space to its right edits the label.
                <span className="tables__row-text tables__row-linkcell" onClick={() => live && setLinkEdit(row.id)}>
                  <button
                    type="button"
                    className="tables__row-link"
                    title={`Open ${row.file}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (row.card) useTableFocus.getState().request(row.file!, row.card);
                      useWorkspace
                        .getState()
                        .openFile(row.file!, { newTab: wantsBackgroundTab(e) ? 'background' : true });
                    }}
                  >
                    {row.text || displayName(row.file)}
                  </button>
                </span>
              ) : live ? (
                // Click the text to edit it where it is written, like a document title. Entries that stand for a file
                // look like links: a click on the text opens the file in view mode and edits the label in edit mode.
                <TitleField
                  as="span"
                  multiline
                  label={`Row ${first + i}`}
                  value={row.text}
                  fallback={row.file ? displayName(row.file) : row.table ? '(table)' : '(empty)'}
                  editable
                  startEditing={fresh === row.id || linkEdit === row.id}
                  inputRef={linkEdit === row.id ? (el) => el?.focus() : focusRef(row.id)}
                  onChange={(text) => onRowText(row.id, text)}
                  onCommit={() => {
                    setTyping(null);
                    setLinkEdit(null);
                    onSettled(row.id);
                  }}
                  // Enter adds the next row right below, so a whole table can be typed in one go (edit mode).
                  onEnter={() => edit && onInsertRow(i + 1)}
                  className={`tables__row-text${row.file || row.table ? ' tables__row-link' : ''}`}
                />
              ) : (
                <span className="tables__row-text">{row.text || <span className="text-muted">(empty)</span>}</span>
              )}
              {row.file && !edit && <RowFileIcon path={row.file} />}
              {row.table && !row.file && !edit && (
                <button
                  type="button"
                  className="tables__row-file-icon tables__row-table-jump"
                  title="Show and roll this table"
                  onClick={() => onJumpTable(row.table!, true, row.tableFile)}
                >
                  <Icon name="table" size={14} label="Show and roll the table of this entry" />
                </button>
              )}
              {edit && (
                <button
                  type="button"
                  className="icon-button icon-button--small tables__row-remove"
                  title="Remove row"
                  onClick={() => onRemoveRow(row.id)}
                >
                  <Icon name="close" size={12} label={`Remove row ${first + i}`} />
                </button>
              )}
              {edit && i === sides - 1 && (
                <RowGap bottom label={`Add a row to ${name}`} onAdd={() => onInsertRow(sides)} />
              )}
            </li>
          ))}
        </ol>
      )}

      {edit && sides === 0 && (
        <div className="tables__row-adder">
          <button
            type="button"
            className="icon-button icon-button--small tables__row-add"
            title="Add row"
            onClick={() => onInsertRow(0)}
          >
            <Icon name="plus" size={14} label={`Add a row to ${name}`} />
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * The plus on the edge between two rows (or below the last one): it shows while hovering that edge and adds a row
 * there. Only the one at the bottom is a tab stop; Enter in a row adds the next one anyway.
 */
function RowGap({ label, bottom = false, onAdd }: { label: string; bottom?: boolean; onAdd: () => void }) {
  return (
    <button
      type="button"
      className={`tables__gap${bottom ? ' tables__gap--bottom' : ''}`}
      title="Add row"
      aria-label={label}
      tabIndex={bottom ? undefined : -1}
      onClick={onAdd}
    >
      <span className="tables__gap-plus">
        <Icon name="plus" size={12} />
      </span>
    </button>
  );
}

/**
 * The die of a table in edit mode: an input in the place of the roll button, taking any notation (empty = one side per
 * row). See docs/ui/Random Tables View.md#Dice
 */
function DieField({
  table,
  name,
  onDice,
}: {
  table: RollTable;
  name: string;
  onDice: (patch: Pick<RollTable, 'dice' | 'outOfRange'>) => void;
}) {
  // What is being typed; the file only takes readable notation (or none).
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? table.dice ?? '';
  const parsed = value.trim() ? parseNotation(value) : null;
  const error = parsed && !parsed.ok ? parsed.error : null;
  return (
    <span className="secondary-button tables__roll tables__die">
      <Icon name="d20" size={14} />
      {/* The invisible copy of the text gives the input the width of its text, so it is as wide as the roll button. */}
      <span className="tables__die-text">
        <span className="tables__die-sizer" aria-hidden="true">
          {value || `1d${Math.max(table.rows.length, 1)}`}
        </span>
        <input
          className="tables__die-input"
          aria-label={`Die of ${name}`}
          aria-invalid={error ? 'true' : undefined}
          title={error ?? 'Any dice notation, e.g. 2d6 or 1d100. Empty: one side per row.'}
          placeholder={`1d${Math.max(table.rows.length, 1)}`}
          size={1}
          spellCheck={false}
          value={value}
          onChange={(e) => {
            const text = e.target.value;
            setDraft(text);
            if (!text.trim()) onDice({ dice: undefined, outOfRange: table.outOfRange });
            else if (parseNotation(text).ok) onDice({ dice: text.trim(), outOfRange: table.outOfRange });
          }}
          onBlur={() => setDraft(null)}
        />
      </span>
    </span>
  );
}

/**
 * The small (!) in edit mode when the die and the rows don't match; its text says how. Clicking it opens a menu to
 * choose what a roll without a row does (roll again, or take the nearest row).
 */
function DiceWarning({
  table,
  name,
  mismatch,
  onDice,
}: {
  table: RollTable;
  name: string;
  mismatch: string;
  onDice: (patch: Pick<RollTable, 'dice' | 'outOfRange'>) => void;
}) {
  const nearest = table.outOfRange === 'nearest';
  return (
    <button
      type="button"
      className="icon-button icon-button--small tables__dice-warning"
      aria-label={`Warning: ${mismatch}`}
      title={`${mismatch} Click to choose what happens to rolls without a row.`}
      onClick={(e) =>
        openMenu(
          e.currentTarget,
          [
            {
              label: 'Roll again',
              icon: nearest ? undefined : 'check',
              onSelect: () => onDice({ dice: table.dice, outOfRange: undefined }),
            },
            {
              label: 'Take the nearest row',
              icon: nearest ? 'check' : undefined,
              onSelect: () => onDice({ dice: table.dice, outOfRange: 'nearest' }),
            },
          ],
          `Rolls without a row in ${name}`,
        )
      }
    >
      <Icon name="alert" size={14} />
    </button>
  );
}

/** The card or spell a drag carries (`CARD_DRAG_TYPE` first), or null. */
function readCardDrag(data: DataTransfer): CardRef | null {
  return readCardRef(data.getData(CARD_DRAG_TYPE), 'card') ?? readCardRef(data.getData(SPELL_DRAG_TYPE), 'spell');
}
