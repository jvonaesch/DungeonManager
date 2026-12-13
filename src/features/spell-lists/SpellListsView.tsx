import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Icon } from '../../icons/Icon';
import type { ListedSpell, SpellList, SpellLists } from '../../types/spellLists';
import type { SheetMode } from '../settings/settingsStore';
import { openMenu } from '../../app/menu/menuStore';
import { confirm } from '../../app/dialogs/confirmStore';
import { displayName } from '../campaign/fs/paths';
import { TitleField } from '../documents/TitleField';
import { useNameField } from '../documents/namedFiles';
import { dropZone, isAfter, type DropZone } from '../party/dropZone';
import { useDropHighlight } from '../party/useDropHighlight';
import { useFocusNew } from '../stat-sheet/useFocusNew';
import { FoldToggle } from '../stat-sheet/FoldToggle';
import { NumberField, RollableNotation, TextField } from '../stat-sheet/fields';
import { plainName } from '../stat-sheet/equipment';
import { parseNotation } from '../dice/notation';
import { InlineField } from '../text/InlineField';
import { MarkdownField } from '../text/MarkdownField';
import { InlineMarkdown } from '../text/TextView';
import { useSaveToLibrary } from '../library/useSaveToLibrary';
import { openSpellLibrary } from '../library/libraryPicker';
import {
  SPELL_DETAIL_KEYS,
  SPELL_DETAIL_LABELS,
  spellDetailRows,
  spellLevelLabel,
  useSpellLibrary,
  type LibrarySpell,
} from '../library/spellLibrary';
import { rowDropIndex } from '../tables/tableEdits';
import {
  LIST_DRAG_TYPE,
  SPELL_DRAG_TYPE,
  addList,
  addSpell,
  copyList,
  dropList,
  insertSpells,
  listedSpell,
  markListMovedOut,
  markSpellMovedOut,
  moveList,
  moveSpell,
  newList,
  placeSpell,
  readListDrag,
  readSpellDrag,
  removeList,
  removeSpell,
  swapLists,
  takeListMovedOut,
  takeSpellMovedOut,
  updateList,
  updateSpell,
} from './spellListEdits';
import '../../styles/stat-sheet.css';
import '../../styles/tables.css';
import '../../styles/spell-lists.css';

/**
 * The view of a spell lists file (experimental): spell lists as cards. Each card has its own pencil for edit mode; spells
 * are added as new ones or from the spell library, and are reordered or moved into other lists (also of other spell
 * lists files) by dragging their "..." button. Lists are reordered by dragging their head.
 * See docs/ui/Spell Lists View.md
 */
export interface SpellListsViewProps {
  path: string;
  lists: SpellLists;
  mode: SheetMode;
  writable: boolean;
  onChange: (next: SpellLists) => void;
  /** Only the cards, without the file's heading and the add buttons (a preview of one list in a text). */
  bare?: boolean;
}

export function SpellListsView({ path, lists: file, mode, writable, onChange, bare = false }: SpellListsViewProps) {
  const tabEdit = writable && mode === 'edit';
  const live = writable;
  /** Lists switched to edit mode with their own pencil (or because a spell or the list was just added). */
  const [editing, setEditing] = useState<Set<string>>(() => new Set());
  const focus = useFocusNew();
  const [fresh, setFresh] = useState<string | null>(null);
  const nameField = useNameField(path);
  // Adding from the library is async, so it adds to the file as it is by then.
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

  const addNewList = () => {
    const list = newList(file);
    focus.request(list.id);
    setFresh(list.id);
    setEditingOf(list.id, true);
    onChange(addList(file, list));
  };

  const acceptsList = (e: DragEvent) => live && e.dataTransfer.types.includes(LIST_DRAG_TYPE);

  /** A list dropped on a card: swap (middle) or before / after it (edges); from another file it is moved in. */
  const dropOnList = (data: DataTransfer, onto?: { id: string; zone: DropZone }) => {
    const dragged = readListDrag(data.getData(LIST_DRAG_TYPE));
    if (!dragged) return;
    if (dragged.file !== path) {
      const copy = copyList(file, dragged.list);
      const added = addList(file, copy);
      // The file it came from removes it when the drag ends, so the list is moved, not copied.
      markListMovedOut(dragged.file, dragged.list.id);
      return onChange(onto ? dropList(added, copy.id, onto.id, onto.zone !== 'swap' && isAfter(onto.zone)) : added);
    }
    if (!onto) return onChange(moveList(file, dragged.list.id, file.lists.length));
    if (onto.zone === 'swap') return onChange(swapLists(file, dragged.list.id, onto.id));
    onChange(dropList(file, dragged.list.id, onto.id, isAfter(onto.zone)));
  };

  /** A spell dropped into a gap of a list: moved within this file, or moved here from another spell lists file. */
  const dropSpell = (list: SpellList, data: DataTransfer, at: number) => {
    const dragged = readSpellDrag(data.getData(SPELL_DRAG_TYPE));
    if (!dragged) return;
    if (dragged.file === path) return onChange(placeSpell(file, dragged.spell.id, list.id, at));
    onChange(insertSpells(file, list.id, [dragged.spell], at));
    markSpellMovedOut(dragged.file, dragged.spell.id);
  };

  return (
    <div
      className={`tables spell-lists sheet sheet--${tabEdit ? 'edit' : 'view'}`}
      onDragOver={(e) => {
        if (!acceptsList(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(e) => {
        if (!acceptsList(e)) return;
        e.preventDefault();
        dropOnList(e.dataTransfer);
      }}
    >
      {!bare && (
        <header className="tables__top">
          <div>
            <TitleField
              label="Spell lists name"
              value={file.name}
              fallback={displayName(path)}
              editable={live}
              {...nameField}
              onChange={(name) => onChange({ ...file, name })}
              className="sheet__name"
            />
            <p className="sheet__subtitle text-muted">
              {file.lists.length === 1 ? '1 list' : `${file.lists.length} lists`} · experimental
            </p>
          </div>
        </header>
      )}

      {file.lists.length === 0 ? (
        <p className="text-muted tables__empty">No spell lists yet.{live ? ' Add one with the button below.' : ''}</p>
      ) : (
        <ul className="tables__list spell-lists__list">
          {file.lists.map((list) => (
            <ListCard
              key={list.id}
              list={list}
              filePath={path}
              tabEdit={tabEdit}
              editing={editing.has(list.id)}
              live={live}
              fresh={fresh}
              focus={focus}
              onSettled={(id) => setFresh((now) => (now === id ? null : now))}
              onToggleEdit={() => setEditingOf(list.id, !editing.has(list.id))}
              onRename={(name) => onChange(updateList(file, list.id, { name }))}
              onRemove={async () => {
                const ok =
                  list.spells.length === 0 ||
                  (await confirm({
                    title: 'Remove list?',
                    message: `This removes "${list.name.trim() || 'Untitled list'}" and its ${list.spells.length} spells from the file.`,
                    confirmLabel: 'Remove',
                    danger: true,
                  }));
                if (ok) onChange(removeList(file, list.id));
              }}
              onAddSpell={(index) => {
                const result = addSpell(file, list.id, index);
                focus.request(`spell:${result.spellId}`);
                setEditingOf(list.id, true);
                onChange(result.file);
                return result.spellId;
              }}
              onAddFromLibrary={() =>
                openSpellLibrary((entry) => {
                  const spell = listedSpell(latest.current, entry);
                  onChange(insertSpells(latest.current, list.id, [spell]));
                })
              }
              onSpell={(spellId, patch) => onChange(updateSpell(file, list.id, spellId, patch))}
              onMoveSpell={(spellId, by) => onChange(moveSpell(file, list.id, spellId, by))}
              onRemoveSpell={(spellId) => onChange(removeSpell(file, list.id, spellId))}
              acceptsList={acceptsList}
              onDropList={(data, zone) => dropOnList(data, { id: list.id, zone })}
              onDropSpell={(data, at) => dropSpell(list, data, at)}
              onSpellDragEnd={(spellId) => {
                if (takeSpellMovedOut(path, spellId)) onChange(removeSpell(latest.current, list.id, spellId));
              }}
              onListDragEnd={() => {
                if (takeListMovedOut(path, list.id)) onChange(removeList(latest.current, list.id));
              }}
            />
          ))}
        </ul>
      )}

      {live && !bare && (
        <div className="tables__adds">
          <button type="button" className="secondary-button" onClick={addNewList}>
            <Icon name="plus" size={16} />
            Add list
          </button>
        </div>
      )}
    </div>
  );
}

function isTextField(el: EventTarget): boolean {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

function ListCard({
  list,
  filePath,
  tabEdit,
  editing,
  live,
  fresh,
  focus,
  onSettled,
  onToggleEdit,
  onRename,
  onRemove,
  onAddSpell,
  onAddFromLibrary,
  onSpell,
  onMoveSpell,
  onRemoveSpell,
  acceptsList,
  onDropList,
  onDropSpell,
  onSpellDragEnd,
  onListDragEnd,
}: {
  list: SpellList;
  filePath: string;
  tabEdit: boolean;
  editing: boolean;
  live: boolean;
  fresh: string | null;
  focus: ReturnType<typeof useFocusNew>;
  onSettled: (id: string) => void;
  onToggleEdit: () => void;
  onRename: (name: string) => void;
  onRemove: () => void;
  /** Adds an empty spell and returns its id. */
  onAddSpell: (index?: number) => string;
  onAddFromLibrary: () => void;
  onSpell: (spellId: string, patch: Partial<ListedSpell>) => void;
  onMoveSpell: (spellId: string, by: -1 | 1) => void;
  onRemoveSpell: (spellId: string) => void;
  acceptsList: (e: DragEvent) => boolean;
  onDropList: (data: DataTransfer, zone: DropZone) => void;
  onDropSpell: (data: DataTransfer, at: number) => void;
  onSpellDragEnd: (spellId: string) => void;
  onListDragEnd: () => void;
}) {
  const edit = tabEdit || (live && editing);
  const [target, setTarget] = useDropHighlight<DropZone>();
  /** The gap a dragged spell would land in. */
  const [gap, setGap] = useDropHighlight<number>();
  const [naming, setNaming] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  /** Spells whose details are folded open in edit mode (new spells start open). */
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const spellList = useRef<HTMLUListElement>(null);
  const draggingSelf = useRef(false);
  const name = list.name.trim() || 'Untitled list';
  const carriesSpell = (e: DragEvent) => live && e.dataTransfer.types.includes(SPELL_DRAG_TYPE);
  const gapAt = (y: number) =>
    rowDropIndex(
      Array.from(spellList.current?.children ?? [], (el) => el.getBoundingClientRect()),
      y,
    );

  const toggleExpanded = (id: string) =>
    setExpanded((all) => {
      const next = new Set(all);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  /** A new spell opens its details for typing. */
  const addNewSpell = () => setExpanded((all) => new Set(all).add(onAddSpell()));

  return (
    <li
      className={`card tables__card spell-lists__card${target ? ` tables__card--${target === 'swap' ? 'target' : `drop-${target}`}` : ''}${gap !== false ? ' tables__card--files' : ''}`}
      aria-label={name}
      data-list-id={list.id}
      tabIndex={-1}
      onDragOver={(e) => {
        if (carriesSpell(e)) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          return setGap(gapAt(e.clientY));
        }
        if (!acceptsList(e) || draggingSelf.current) return;
        e.preventDefault();
        e.stopPropagation();
        setGap(false);
        setTarget(dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setTarget(false);
          setGap(false);
        }
      }}
      onDrop={(e) => {
        setTarget(false);
        setGap(false);
        if (carriesSpell(e)) {
          e.preventDefault();
          e.stopPropagation();
          return onDropSpell(e.dataTransfer, gapAt(e.clientY));
        }
        if (!acceptsList(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onDropList(e.dataTransfer, dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
    >
      <header
        className="tables__card-head"
        draggable={live && !naming}
        onFocus={(e) => isTextField(e.target) && setNaming(true)}
        onBlur={() => setNaming(false)}
        title={live ? 'Drag to reorder, or into another spell lists file' : undefined}
        onContextMenu={(e) => {
          if (!live || isTextField(e.target)) return;
          e.preventDefault();
          openMenu(
            { x: e.clientX, y: e.clientY },
            [{ label: 'Remove list', icon: 'trash', danger: true, onSelect: onRemove }],
            'List options',
          );
        }}
        onDragStart={(e) => {
          draggingSelf.current = true;
          e.dataTransfer.setData(LIST_DRAG_TYPE, JSON.stringify({ file: filePath, list }));
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          draggingSelf.current = false;
          onListDragEnd();
        }}
      >
        {live ? (
          <TitleField
            as="h3"
            label="List name"
            value={list.name}
            fallback={name}
            editable
            multiline
            startEditing={fresh === list.id}
            inputRef={focus.ref(list.id)}
            onChange={onRename}
            onCommit={() => {
              setNaming(false);
              onSettled(list.id);
            }}
            className="card__title tables__name"
          />
        ) : (
          <h3 className="card__title tables__name">{name}</h3>
        )}
        <span className="text-muted spell-lists__count">{list.spells.length}</span>
        {live && (
          <button
            type="button"
            className="icon-button icon-button--small tables__more"
            title="List options"
            aria-haspopup="menu"
            onClick={(e) =>
              openMenu(
                e.currentTarget,
                [
                  ...(tabEdit
                    ? []
                    : [
                        {
                          label: editing ? 'Done editing' : 'Edit',
                          icon: editing ? ('check' as const) : ('pencil' as const),
                          onSelect: onToggleEdit,
                        },
                      ]),
                  { label: 'Add spell', icon: 'plus' as const, onSelect: addNewSpell },
                  { label: 'Add spell from library', icon: 'book' as const, onSelect: onAddFromLibrary },
                  'separator' as const,
                  { label: 'Remove list', icon: 'trash' as const, danger: true, onSelect: onRemove },
                ],
                `${name} options`,
              )
            }
          >
            <Icon name="more" size={14} label={`${name} actions`} />
          </button>
        )}
      </header>

      {list.spells.length === 0 ? (
        <p className="text-muted tables__empty-rows">
          No spells yet.{live ? ' Add one below, or drop a spell here.' : ''}
        </p>
      ) : (
        <ul ref={spellList} className="spells__list spell-lists__spells" aria-label={`Spells of ${name}`}>
          {list.spells.map((spell, i) => (
            <SpellItem
              key={spell.id}
              spell={spell}
              index={i}
              count={list.spells.length}
              listName={name}
              filePath={filePath}
              listId={list.id}
              edit={edit}
              live={live}
              dropClass={
                gap === i
                  ? ' row--drop-before'
                  : gap === list.spells.length && i === list.spells.length - 1
                    ? ' row--drop-after'
                    : ''
              }
              isOpen={open === spell.id}
              onToggleOpen={() => setOpen((now) => (now === spell.id ? null : spell.id))}
              expanded={expanded.has(spell.id)}
              onToggleExpanded={() => toggleExpanded(spell.id)}
              focus={focus}
              onChange={(patch) => onSpell(spell.id, patch)}
              onMove={(by) => onMoveSpell(spell.id, by)}
              onRemove={() => onRemoveSpell(spell.id)}
              onDragEnd={() => onSpellDragEnd(spell.id)}
            />
          ))}
        </ul>
      )}

      {edit && (
        <div className="sheet__add-row spell-lists__adds">
          <button type="button" className="text-button sheet__add" onClick={addNewSpell}>
            <Icon name="plus" size={14} />
            Add spell
          </button>
          <button type="button" className="text-button sheet__add" onClick={onAddFromLibrary}>
            <Icon name="book" size={14} />
            Add spell from library
          </button>
        </div>
      )}
    </li>
  );
}

function SpellItem({
  spell,
  index,
  count,
  listName,
  filePath,
  listId,
  edit,
  live,
  dropClass,
  isOpen,
  onToggleOpen,
  expanded,
  onToggleExpanded,
  focus,
  onChange,
  onMove,
  onRemove,
  onDragEnd,
}: {
  spell: ListedSpell;
  index: number;
  count: number;
  listName: string;
  filePath: string;
  listId: string;
  edit: boolean;
  live: boolean;
  dropClass: string;
  isOpen: boolean;
  onToggleOpen: () => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  focus: ReturnType<typeof useFocusNew>;
  onChange: (patch: Partial<ListedSpell>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onDragEnd: () => void;
}) {
  const label = plainName(spell.name) || 'spell';
  const { items, saved, note } = useSaveToLibrary<LibrarySpell>(spell, useSpellLibrary);
  const details = spellDetailRows(spell);
  const handle = {
    draggable: live,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(SPELL_DRAG_TYPE, JSON.stringify({ file: filePath, list: listId, spell }));
      e.dataTransfer.effectAllowed = 'move';
      const row = (e.currentTarget as HTMLElement).closest('li');
      if (row) e.dataTransfer.setDragImage(row, 16, 16);
    },
    onDragEnd,
  };
  const menuButton = live && (
    <button
      type="button"
      className={`icon-button icon-button--small row-menu${saved ? ' feature__bookmark--saved' : ''}`}
      title={note || `${label} options (drag into another list)`}
      aria-haspopup="menu"
      {...handle}
      onClick={(e) =>
        openMenu(
          e.currentTarget,
          [
            ...items,
            'separator',
            { label: 'Move up', icon: 'chevron-up', disabled: index === 0, onSelect: () => onMove(-1) },
            { label: 'Move down', icon: 'chevron-down', disabled: index === count - 1, onSelect: () => onMove(1) },
            'separator',
            { label: 'Remove spell', icon: 'trash', danger: true, onSelect: onRemove },
          ],
          `${label} options`,
        )
      }
    >
      <Icon name="more" size={14} label={`${label} actions`} />
    </button>
  );

  if (!edit)
    return (
      <li className={`spell${dropClass}`} data-spell-id={spell.id}>
        <details open={isOpen}>
          <summary
            onClick={(e) => {
              e.preventDefault();
              onToggleOpen();
            }}
          >
            <Icon name="chevron-right" size={12} className="icon spell__chevron" />
            <span className="spell__name">
              <InlineMarkdown path={filePath} text={spell.name} />
            </span>
            <span className="text-muted spell-lists__level">{spellLevelLabel(spell.level)}</span>
          </summary>
          {details.length > 0 && (
            <dl className="spell__details">
              {details.map(([name, value]) => (
                <div key={name}>
                  <dt className="text-muted">{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <MarkdownField
            path={filePath}
            label={`${label} description`}
            value={spell.description ?? ''}
            editable={false}
            empty="No description"
            compact
          />
        </details>
        {spell.damage && (
          <RollableNotation notation={spell.damage} label={`${listName} · ${label}`} name={spell.name} />
        )}
        {menuButton}
      </li>
    );

  return (
    <li className={`spell spell--edit${expanded ? ' spell--expanded' : ''}${dropClass}`} data-spell-id={spell.id}>
      <div className="spell__head">
        <FoldToggle expanded={expanded} name={label} onToggle={onToggleExpanded} />
        <InlineField
          path={filePath}
          label="Spell name"
          className="spell__name-input"
          value={spell.name}
          editable
          focusRef={focus.ref(`spell:${spell.id}`)}
          onChange={(name) => onChange({ name })}
        />
        <span className="attack__field">
          <span className="text-muted">Level</span>
          <NumberField
            label={`${label} level`}
            value={spell.level}
            min={0}
            max={9}
            editable
            onChange={(level) => onChange({ level })}
          />
        </span>
        {menuButton}
      </div>
      {expanded && (
        <>
          <div className="spell__details-edit">
            <TextField
              label={`${label} damage`}
              placeholder="Roll, e.g. 8d6"
              value={spell.damage ?? ''}
              invalid={!!spell.damage && !parseNotation(spell.damage).ok}
              editable
              onChange={(damage) => onChange({ damage: damage || undefined })}
              className="sheet__short-input"
            />
            {SPELL_DETAIL_KEYS.map((key) => (
              <TextField
                key={key}
                label={`${label} ${SPELL_DETAIL_LABELS[key].toLowerCase()}`}
                placeholder={SPELL_DETAIL_LABELS[key]}
                value={spell[key] ?? ''}
                editable
                onChange={(value) => onChange({ [key]: value || undefined })}
              />
            ))}
            <label className="sheet__inline">
              <input
                type="checkbox"
                checked={!!spell.concentration}
                onChange={(e) => onChange({ concentration: e.target.checked || undefined })}
              />
              Concentration
            </label>
          </div>
          <MarkdownField
            path={filePath}
            label={`${label} description`}
            placeholder="Description (markdown)"
            value={spell.description ?? ''}
            editable
            compact
            onChange={(description) => onChange({ description: description || undefined })}
          />
        </>
      )}
    </li>
  );
}
