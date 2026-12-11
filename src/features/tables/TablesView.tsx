import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import type { RollTable, Tables } from '../../types/tables';
import type { SheetMode } from '../settings/settingsStore';
import { useRoller } from '../dice/rollerStore';
import { parseNotation } from '../dice/notation';
import { openMenu } from '../../app/menu/menuStore';
import { confirm } from '../../app/dialogs/confirmStore';
import { dirname, displayName } from '../campaign/fs/paths';
import { useCampaign } from '../campaign/campaignStore';
import { openSrdCreatures } from '../srd/creaturePicker';
import { dataFileLabels, newDataFile } from '../../types/dataFile';
import { draggedPaths, DRAG_TYPE } from '../campaign/actions';
import { useWorkspace } from '../workspace/workspaceStore';
import { useNameField } from '../documents/namedFiles';
import { TitleField } from '../documents/TitleField';
import { CardEditToggle } from '../initiative/CombatantParts';
import { dropZone, isAfter, type DropZone } from '../party/dropZone';
import { useDropHighlight } from '../party/useDropHighlight';
import { useFocusNew } from '../stat-sheet/useFocusNew';
import { MAX_REROLLS, diceLabel, diceMismatch, firstRowNumber, rowForRoll, tableDice } from './tableDice';
import { SaveToLibraryButton } from '../library/SaveToLibraryButton';
import { openTableLibrary } from '../library/libraryPicker';
import { fromLibraryTable, useTableLibrary } from '../library/tableLibrary';
import {
  ROW_DRAG_TYPE,
  TABLE_DRAG_TYPE,
  addFileRows,
  addRow,
  addTable,
  copyTable,
  dropTable,
  insertRows,
  markRowMovedOut,
  linkRow,
  moveRow,
  moveTable,
  newTable,
  placeRow,
  readRowDrag,
  readTableDrag,
  removeRow,
  removeTable,
  rowDropIndex,
  swapTables,
  takeRowMovedOut,
  updateRow,
  updateTable,
} from './tableEdits';
import '../../styles/stat-sheet.css';
import '../../styles/tables.css';

/**
 * The view of a tables file (experimental): roll tables as cards. A table is rolled with one die that has as many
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

export function TablesView({ path, tables: file, mode, writable, onChange }: TablesViewProps) {
  const tabEdit = writable && mode === 'edit';
  const live = writable;
  /** Tables switched to edit mode with their own pencil (or because a row or the table was just added). */
  const [editing, setEditing] = useState<Set<string>>(() => new Set());
  const [rolled, setRolled] = useState<Record<string, Rolled>>({});
  const focus = useFocusNew();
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
    useWorkspace.getState().openFile(created, kind === 'statSheet' ? { mode: 'edit' } : undefined);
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

  const roll = (table: RollTable) => {
    const rollDice = tableDice(table);
    if (!rollDice) return;
    const name = table.name.trim() || 'Table';
    let rerolls = 0;
    useRoller.getState().openRoller(
      rollDice,
      `${title} · ${name}`,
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

  const insertRow = (table: RollTable, index: number) => {
    const result = addRow(file, table.id, index);
    focus.request(result.rowId);
    setEditingOf(table.id, true);
    // Row numbers move, so an old highlight would point at the wrong row.
    clearRoll(table.id);
    onChange(result.file);
  };

  const addNewTable = () => {
    const table = newTable(file);
    focus.request(table.id);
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
  const dropFiles = (table: RollTable, data: DataTransfer, index?: number) => {
    const paths = draggedPaths(data).filter((p) => p !== path);
    if (!paths.length) return;
    clearRoll(table.id);
    onChange(addFileRows(file, table.id, paths, displayName, index));
  };
  /** A row dropped into a gap of a table: moved within this file, or moved here from another tables file. */
  const dropRow = (table: RollTable, data: DataTransfer, index: number) => {
    const dragged = readRowDrag(data.getData(ROW_DRAG_TYPE));
    if (!dragged) return;
    clearRoll(table.id);
    if (dragged.file === path) {
      clearRoll(dragged.table);
      return onChange(placeRow(file, dragged.row.id, table.id, index));
    }
    onChange(insertRows(file, table.id, [dragged.row], index));
    // The file it came from removes it when the drag ends.
    markRowMovedOut(dragged.file, dragged.row.id);
  };
  /** The drag of a row ended: if it was dropped into another tables file it leaves this one (`latest` above). */
  const rowDragEnded = (tableId: string, rowId: string) => {
    if (!takeRowMovedOut(path, rowId)) return;
    clearRoll(tableId);
    onChange(removeRow(latest.current, tableId, rowId));
  };
  /** A card dropped on a card: swap (middle) or before / after it (edges); from another file it is copied in. */
  const drop = (data: DataTransfer, onto?: { id: string; zone: DropZone }) => {
    const dragged = readTableDrag(data.getData(TABLE_DRAG_TYPE));
    if (!dragged) return;
    if (dragged.file !== path) {
      const copy = copyTable(file, dragged.table);
      const added = addTable(file, copy);
      if (!onto) return onChange(added);
      return onChange(dropTable(added, copy.id, onto.id, onto.zone !== 'swap' && isAfter(onto.zone)));
    }
    if (!onto) return onChange(moveTable(file, dragged.table.id, file.tables.length));
    if (onto.zone === 'swap') return onChange(swapTables(file, dragged.table.id, onto.id));
    onChange(dropTable(file, dragged.table.id, onto.id, isAfter(onto.zone)));
  };

  return (
    <div
      className={`tables sheet sheet--${tabEdit ? 'edit' : 'view'}`}
      onDragOver={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === 'copy' ? 'copy' : 'move';
      }}
      onDrop={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        drop(e.dataTransfer);
      }}
    >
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
            <span className="tables__badge" title="This document type is experimental and may still change">
              Experimental
            </span>
          </p>
        </div>
      </header>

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
              focusRef={focus.ref}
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
              onDropTable={(data, zone) => drop(data, { id: table.id, zone })}
              acceptsDrag={acceptsDrag}
              acceptsFiles={acceptsFiles}
              onDropFiles={(data, index) => dropFiles(table, data, index)}
              onDropRow={(data, index) => dropRow(table, data, index)}
              onRowDragEnd={(rowId) => rowDragEnded(table.id, rowId)}
            />
          ))}
        </ul>
      )}

      {live && (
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

function TableCard({
  table,
  filePath,
  tabEdit,
  editing,
  live,
  rolled,
  focusRef,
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
  onDropTable,
  acceptsDrag,
  acceptsFiles,
  onDropFiles,
  onDropRow,
  onRowDragEnd,
}: {
  table: RollTable;
  filePath: string;
  tabEdit: boolean;
  editing: boolean;
  live: boolean;
  rolled?: Rolled;
  focusRef: (key: string) => (el: HTMLInputElement | null) => void;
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
  onDropTable: (data: DataTransfer, zone: DropZone) => void;
  acceptsDrag: (e: DragEvent) => boolean;
  acceptsFiles: (e: DragEvent) => boolean;
  onDropFiles: (data: DataTransfer, index?: number) => void;
  onDropRow: (data: DataTransfer, index: number) => void;
  onRowDragEnd: (rowId: string) => void;
}) {
  const edit = tabEdit || (live && editing);
  const [target, setTarget] = useDropHighlight<DropZone>();
  const [fileTarget, setFileTarget] = useDropHighlight();
  /** The gap between rows a dragged row or file would drop into (0 = above the first row). */
  const [gap, setGap] = useDropHighlight<{ at: number }>();
  /** A name or row is being typed in: its element is not draggable meanwhile, so text can be selected with the mouse. */
  const [naming, setNaming] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  const rowList = useRef<HTMLOListElement>(null);
  const name = table.name.trim() || 'Untitled table';
  const sides = table.rows.length;
  const canRoll = !!tableDice(table);
  const label = diceLabel(table);
  const first = firstRowNumber(table);
  const mismatch = edit ? diceMismatch(table) : null;

  const carriesRow = (e: DragEvent) => live && e.dataTransfer.types.includes(ROW_DRAG_TYPE);
  const gapAt = (y: number) =>
    rowDropIndex(
      Array.from(rowList.current?.children ?? [], (el) => el.getBoundingClientRect()),
      y,
    );

  const rowMenu = (e: { preventDefault: () => void; clientX: number; clientY: number }, i: number) => {
    if (!live) return;
    e.preventDefault();
    openMenu(
      { x: e.clientX, y: e.clientY },
      [
        { label: 'Add row before', icon: 'plus', onSelect: () => onInsertRow(i) },
        { label: 'Add row after', icon: 'plus', onSelect: () => onInsertRow(i + 1) },
        'separator',
        // Entries without a file can get a new one, linked right away.
        ...(table.rows[i].file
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

  const rowKeys = (e: KeyboardEvent<HTMLInputElement>, i: number) => {
    // Enter adds the next row right below, so a whole table can be typed in one go.
    if (e.key === 'Enter') {
      e.preventDefault();
      onInsertRow(i + 1);
    }
  };

  const dropClass = (i: number) =>
    !gap
      ? ''
      : gap.at === i
        ? ' tables__row--drop-before'
        : gap.at === sides && i === sides - 1
          ? ' tables__row--drop-after'
          : '';

  return (
    <li
      className={`card tables__card${fileTarget || (gap && sides === 0) ? ' tables__card--files' : ''}${target ? ` tables__card--${target === 'swap' ? 'target' : `drop-${target}`}` : ''}`}
      aria-label={name}
      onDragOver={(e) => {
        // Rows and files land in the gap under the pointer (a row also carries its file, so it comes first).
        if (carriesRow(e) || acceptsFiles(e)) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = carriesRow(e) && e.dataTransfer.effectAllowed !== 'copy' ? 'move' : 'copy';
          setGap({ at: gapAt(e.clientY) });
          return;
        }
        if (!acceptsDrag(e)) return;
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
          onDropRow(e.dataTransfer, gapAt(e.clientY));
          return;
        }
        if (acceptsFiles(e)) {
          e.preventDefault();
          e.stopPropagation();
          onDropFiles(e.dataTransfer, gapAt(e.clientY));
          return;
        }
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onDropTable(e.dataTransfer, dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
    >
      <header
        className="tables__card-head"
        draggable={live && !edit && !naming}
        onFocus={(e) => e.target instanceof HTMLInputElement && setNaming(true)}
        onBlur={() => setNaming(false)}
        title={live && !edit ? 'Drag to reorder, or into another random tables file' : undefined}
        onDragStart={(e) => {
          e.dataTransfer.setData(TABLE_DRAG_TYPE, JSON.stringify({ file: filePath, table }));
          e.dataTransfer.effectAllowed = 'copyMove';
        }}
      >
        {edit ? (
          <input
            ref={focusRef(table.id)}
            className="text-input tables__name-input"
            aria-label="Table name"
            placeholder="Table name"
            value={table.name}
            onChange={(e) => onRename(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && sides === 0) {
                e.preventDefault();
                onInsertRow(0);
              }
            }}
          />
        ) : live ? (
          // Click the name to rename it where it is written, like a document title.
          <TitleField
            as="h3"
            label="Table name"
            value={table.name}
            fallback={name}
            editable
            onChange={onRename}
            // A removed input fires no blur, so the end of editing resets the drag state itself.
            onCommit={() => setNaming(false)}
            className="card__title tables__name"
          />
        ) : (
          <h3 className="card__title tables__name">{name}</h3>
        )}
        {!edit && <SaveToLibraryButton entry={table} library={useTableLibrary} noun="table" />}
        {!edit && (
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
        {edit && (
          <span className="tables__card-tools">
            <button type="button" className="icon-button icon-button--small" title="Remove table" onClick={onRemove}>
              <Icon name="trash" size={14} label={`Remove ${name}`} />
            </button>
          </span>
        )}
        {live && !tabEdit && <CardEditToggle name={name} editing={editing} onToggle={onToggleEdit} />}
      </header>

      {edit && <DiceSettings table={table} name={name} mismatch={mismatch} onDice={onDice} />}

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
              draggable={(live || !!row.file) && !edit && typing !== row.id}
              onFocus={(e) => e.target instanceof HTMLInputElement && setTyping(row.id)}
              onBlur={() => setTyping(null)}
              title={
                edit
                  ? undefined
                  : row.file
                    ? `${row.file} · drag to reorder, into another table or into an initiative or party`
                    : live
                      ? 'Drag to reorder or into another table'
                      : undefined
              }
              onDragStart={(e) => {
                // In edit mode only the row number starts a drag (the text field keeps its own mouse handling).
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
              <span
                className="tables__row-number num-value"
                draggable={live && edit}
                title={live && edit ? 'Drag to reorder or into another table' : undefined}
              >
                {first + i}
              </span>
              {edit ? (
                <input
                  ref={focusRef(row.id)}
                  className="text-input tables__row-input"
                  aria-label={`Row ${first + i}`}
                  placeholder="Entry"
                  value={row.text}
                  onChange={(e) => onRowText(row.id, e.target.value)}
                  onKeyDown={(e) => rowKeys(e, i)}
                />
              ) : row.file ? (
                <button
                  type="button"
                  className="tables__row-text tables__row-link"
                  title={`Open ${row.file}`}
                  onClick={() => useWorkspace.getState().openFile(row.file!)}
                >
                  {row.text || displayName(row.file)}
                </button>
              ) : live ? (
                // Click the text to edit it where it is written, like a document title (Enter or leaving ends it).
                <TitleField
                  as="span"
                  label={`Row ${first + i}`}
                  value={row.text}
                  fallback="(empty)"
                  editable
                  onChange={(text) => onRowText(row.id, text)}
                  onCommit={() => setTyping(null)}
                  className="tables__row-text"
                />
              ) : (
                <span className="tables__row-text">{row.text || <span className="text-muted">(empty)</span>}</span>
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
 * The die of a table in edit mode: any notation (empty = one side per row), what happens to rolls without a row, and
 * a small warning when the die and the rows don't match. See docs/ui/Random Tables View.md#Dice
 */
function DiceSettings({
  table,
  name,
  mismatch,
  onDice,
}: {
  table: RollTable;
  name: string;
  mismatch: string | null;
  onDice: (patch: Pick<RollTable, 'dice' | 'outOfRange'>) => void;
}) {
  // What is being typed; the file only takes readable notation (or none).
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? table.dice ?? '';
  const parsed = value.trim() ? parseNotation(value) : null;
  const error = parsed && !parsed.ok ? parsed.error : null;
  return (
    <div className="tables__dice">
      <label className="tables__dice-field">
        <span className="text-muted">Die</span>
        <input
          className="text-input tables__dice-input"
          aria-label={`Die of ${name}`}
          aria-invalid={error ? 'true' : undefined}
          title={error ?? 'Any dice notation, e.g. 2d6 or 1d100. Empty: one side per row.'}
          placeholder={`1d${Math.max(table.rows.length, 1)}`}
          value={value}
          onChange={(e) => {
            const text = e.target.value;
            setDraft(text);
            if (!text.trim()) onDice({ dice: undefined, outOfRange: table.outOfRange });
            else if (parseNotation(text).ok) onDice({ dice: text.trim(), outOfRange: table.outOfRange });
          }}
          onBlur={() => setDraft(null)}
        />
      </label>
      {mismatch && (
        <span className="tables__dice-warning" role="img" aria-label={`Warning: ${mismatch}`} title={mismatch}>
          <Icon name="alert" size={14} />
        </span>
      )}
      {table.dice && (
        <label className="tables__dice-field">
          <span className="text-muted">No row</span>
          <select
            className="text-input tables__dice-select"
            aria-label={`Rolls without a row on ${name}`}
            value={table.outOfRange ?? 'reroll'}
            onChange={(e) =>
              onDice({ dice: table.dice, outOfRange: e.target.value === 'nearest' ? 'nearest' : undefined })
            }
          >
            <option value="reroll">Roll again</option>
            <option value="nearest">Nearest row</option>
          </select>
        </label>
      )}
    </div>
  );
}
