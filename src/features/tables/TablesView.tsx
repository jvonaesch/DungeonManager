import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import type { RollTable, Tables } from '../../types/tables';
import type { SheetMode } from '../settings/settingsStore';
import { dice } from '../dice/dice';
import { useRoller } from '../dice/rollerStore';
import { openMenu } from '../../app/menu/menuStore';
import { confirm } from '../../app/dialogs/confirmStore';
import { dirname, displayName } from '../campaign/fs/paths';
import { useCampaign } from '../campaign/campaignStore';
import { openSrdCreatures } from '../srd/creaturePicker';
import { dataFileLabels, newDataFile } from '../../types/dataFile';
import { draggedPaths, DRAG_TYPE } from '../campaign/actions';
import { useWorkspace } from '../workspace/workspaceStore';
import { useNameField } from '../documents/namedFiles';
import { CardEditToggle } from '../initiative/CombatantParts';
import { dropZone, isAfter, type DropZone } from '../party/dropZone';
import { useDropHighlight } from '../party/useDropHighlight';
import { TextField } from '../stat-sheet/fields';
import { useFocusNew } from '../stat-sheet/useFocusNew';
import { SaveToLibraryButton } from '../library/SaveToLibraryButton';
import { openTableLibrary } from '../library/libraryPicker';
import { fromLibraryTable, useTableLibrary } from '../library/tableLibrary';
import {
  TABLE_DRAG_TYPE,
  addFileRows,
  addRow,
  addTable,
  copyTable,
  dropTable,
  linkRow,
  moveRow,
  moveTable,
  newTable,
  readTableDrag,
  removeRow,
  removeTable,
  rowForRoll,
  swapTables,
  updateRow,
  updateTable,
} from './tableEdits';
import '../../styles/stat-sheet.css';
import '../../styles/tables.css';

/**
 * The view of a tables file (experimental): roll tables as cards. A table is rolled with one die that has as many
 * sides as the table has rows, and the rolled row is highlighted. Each card has its own pencil for edit mode; rows
 * are added with the plus that shows when hovering below the last row, or before / after a row from its context
 * menu; tables are added with the plus button at the bottom and reordered by dragging their head.
 * See docs/ui/Tables View.md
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

/** The *Create and link* section of an entry's context menu (only for entries without a file). */
const linkItems: { kind: LinkKind; label: string; icon: IconName }[] = [
  { kind: 'statSheet', label: 'New Stat Sheet for entry', icon: 'user' },
  { kind: 'srd', label: 'New Stat Sheet from SRD for entry…', icon: 'book' },
  { kind: 'initiative', label: 'New Initiative for entry', icon: 'hourglass' },
  { kind: 'party', label: 'New Party for entry', icon: 'users' },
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
   * name is used. See docs/ui/Tables View.md#File entries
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
    const name = table.name.trim() || 'Table';
    useRoller.getState().openRoller(
      dice(1, table.rows.length),
      `${title} · ${name}`,
      Object.assign(
        (total: number) => {
          const index = rowForRoll(table, total);
          if (index !== null) setRolled((all) => ({ ...all, [table.id]: { total, index } }));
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
          {tabEdit ? (
            <TextField
              label="Tables name"
              value={file.name}
              editable
              {...nameField}
              onChange={(name) => onChange({ ...file, name })}
              className="sheet__name-input"
            />
          ) : (
            <h2 className="sheet__name">{title}</h2>
          )}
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
          {file.tables.map((table, i) => (
            <TableCard
              key={table.id}
              table={table}
              index={i}
              count={file.tables.length}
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
              onMove={(by) => onChange(moveTable(file, table.id, i + by))}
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
  index,
  count,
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
  onMove,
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
}: {
  table: RollTable;
  index: number;
  count: number;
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
  onMove: (by: -1 | 1) => void;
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
}) {
  const edit = tabEdit || (live && editing);
  const [target, setTarget] = useDropHighlight<DropZone>();
  const [fileTarget, setFileTarget] = useDropHighlight();
  const name = table.name.trim() || 'Untitled table';
  const sides = table.rows.length;
  const canRoll = sides >= 2;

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
              ...linkItems.map((item) => ({
                label: item.label,
                icon: item.icon,
                onSelect: () => onCreateLinked(table.rows[i].id, item.kind),
              })),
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

  return (
    <li
      className={`card tables__card${fileTarget ? ' tables__card--files' : ''}${target ? ` tables__card--${target === 'swap' ? 'target' : `drop-${target}`}` : ''}`}
      aria-label={name}
      onDragOver={(e) => {
        if (acceptsFiles(e)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setFileTarget(true);
          return;
        }
        if (!acceptsDrag(e)) return;
        setTarget(dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setTarget(false);
          setFileTarget(false);
        }
      }}
      onDrop={(e) => {
        setTarget(false);
        setFileTarget(false);
        if (acceptsFiles(e)) {
          e.preventDefault();
          e.stopPropagation();
          onDropFiles(e.dataTransfer);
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
        draggable={live && !edit}
        title={live && !edit ? 'Drag to reorder, or into another tables file' : undefined}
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
        ) : (
          <h3 className="card__title tables__name">{name}</h3>
        )}
        <button
          type="button"
          className="secondary-button tables__roll"
          disabled={!canRoll}
          title={canRoll ? `Roll 1d${sides} on ${name}` : 'Add at least two rows to roll on this table'}
          onClick={onRoll}
        >
          <Icon name="d20" size={14} />
          1d{Math.max(sides, 1)}
        </button>
        {edit && (
          <span className="tables__card-tools">
            <button
              type="button"
              className="icon-button icon-button--small"
              title="Move up"
              disabled={index === 0}
              onClick={() => onMove(-1)}
            >
              <Icon name="chevron-up" size={14} label={`Move ${name} up`} />
            </button>
            <button
              type="button"
              className="icon-button icon-button--small"
              title="Move down"
              disabled={index === count - 1}
              onClick={() => onMove(1)}
            >
              <Icon name="chevron-down" size={14} label={`Move ${name} down`} />
            </button>
            <button type="button" className="icon-button icon-button--small" title="Remove table" onClick={onRemove}>
              <Icon name="trash" size={14} label={`Remove ${name}`} />
            </button>
          </span>
        )}
        {!edit && <SaveToLibraryButton entry={table} library={useTableLibrary} noun="table" />}
        {live && !tabEdit && <CardEditToggle name={name} editing={editing} onToggle={onToggleEdit} />}
      </header>

      {rolled && (
        <p className="tables__result" role="status">
          <span>
            Rolled <strong className="num-value">{rolled.total}</strong>
            {rolled.total !== rolled.index + 1 && <> (row {rolled.index + 1})</>}
          </span>
          <button type="button" className="text-button" onClick={onClearRoll}>
            Clear
          </button>
        </p>
      )}

      {sides === 0 ? (
        <p className="text-muted tables__empty-rows">
          No rows yet.{live ? ' Hover below to add one, or press Enter in the name.' : ''}
        </p>
      ) : (
        <ol className="tables__rows" aria-label={`Rows of ${name}`}>
          {table.rows.map((row, i) => (
            <li
              key={row.id}
              className={`tables__row${rolled?.index === i ? ' tables__row--rolled' : ''}`}
              aria-current={rolled?.index === i ? 'true' : undefined}
              onContextMenu={(e) => rowMenu(e, i)}
              draggable={!!row.file && !edit}
              title={row.file && !edit ? `${row.file} · drag into an initiative or party` : undefined}
              onDragStart={(e) => {
                if (!row.file) return;
                e.dataTransfer.setData(DRAG_TYPE, row.file);
                e.dataTransfer.effectAllowed = 'copy';
              }}
            >
              <span className="tables__row-number num-value">{i + 1}</span>
              {edit ? (
                <input
                  ref={focusRef(row.id)}
                  className="text-input tables__row-input"
                  aria-label={`Row ${i + 1}`}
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
                  <Icon name="close" size={12} label={`Remove row ${i + 1}`} />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}

      {edit && (
        <div className="tables__row-adder">
          <button
            type="button"
            className="icon-button icon-button--small tables__row-add"
            title="Add row"
            onClick={() => onInsertRow(sides)}
          >
            <Icon name="plus" size={14} label={`Add a row to ${name}`} />
          </button>
        </div>
      )}
    </li>
  );
}
