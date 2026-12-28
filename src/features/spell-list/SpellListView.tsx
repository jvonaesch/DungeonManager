import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useSmoothHeight } from '../../app/dialogs/useSmoothHeight';
import { useTitleCentre } from '../cards/titleCentre';
import { CardEnlargeTool, CardLinkTool, CardOptionsTool } from '../cards/cardTools';
import { Icon } from '../../icons/Icon';
import { Popup } from '../../app/dialogs/Popup';
import { PopupEditButton } from '../cards/PlainCards';
import type { ListedSpell, SpellList } from '../../types/spellList';
import type { SheetMode } from '../settings/settingsStore';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { displayName } from '../campaign/fs/paths';
import { TitleField } from '../documents/TitleField';
import { useNameField } from '../documents/namedFiles';
import { dropZone, isAfter, type DropZone } from '../party/dropZone';
import { droppedAsCopy, moveOrCopy } from '../workspace/dragCopy';
import { OVER_CARD, useDropHighlight } from '../party/useDropHighlight';
import { useTableFocus } from '../tables/tableFocus';
import { useFocusNew } from '../stat-sheet/useFocusNew';
import { NumberField, RollableNotation, TextField } from '../stat-sheet/fields';
import { plainName } from '../stat-sheet/equipment';
import { parseNotation } from '../dice/notation';
import { MarkdownField } from '../text/MarkdownField';
import { InlineField } from '../text/InlineField';
import { InlineMarkdown } from '../text/TextView';
import { useSaveToLibrary } from '../library/useSaveToLibrary';
import { libraryEntries } from '../cards/cardMenu';
import { openSpellLibrary } from '../library/libraryPicker';
import {
  SPELL_DETAIL_KEYS,
  SPELL_DETAIL_LABELS,
  spellDetailRows,
  spellLevelLabel,
  spellRollKind,
  useSpellLibrary,
  type LibrarySpell,
} from '../library/spellLibrary';
import { useSpellLookup } from './useSpellLookup';
import { LinkedName } from '../library/LinkedName';
import { libraryFallback } from '../library/libraryRef';
import { EntryBody } from '../library/LibraryEntryCard';
import { globalLink, isSynced, libraryLink, resolveSpell } from './spellLinks';
import type { LibraryScope } from '../library/libraryStore';
import { spellLinkItems } from './spellLinkMenu';
import { nameEditable, sourceOf, writeSource } from './spellSource';
import {
  SHEET_SPELL_DRAG_TYPE,
  SPELL_DRAG_TYPE,
  addSpell,
  dropSpell,
  listedSpell,
  markSpellMovedOut,
  moveSpell,
  newSpell,
  readSheetSpellDrag,
  readSpellDrag,
  removeSpell,
  swapSpells,
  takeSpellMovedOut,
  markSheetSpellLink,
  updateSpell,
} from './spellListEdits';
import '../../styles/stat-sheet.css';
import '../../styles/tables.css';
import '../../styles/spell-list.css';

/**
 * The view of a spell list file (experimental): the whole file is one list, and each spell is a card, like the tables of
 * a Random Tables file. Each card has its own pencil for edit mode; spells are added as new ones or from the spell
 * library, reordered by dragging a card by its head, and moved into other spell list files (or onto stat sheets, which
 * then link to them). See docs/ui/Spell List View.md
 */
export interface SpellListViewProps {
  path: string;
  lists: SpellList;
  mode: SheetMode;
  writable: boolean;
  onChange: (next: SpellList) => void;
  /** Only the cards, without the file's heading and the add buttons (a preview of one spell in a text). */
  bare?: boolean;
}

export function SpellListView({ path, lists: file, mode, writable, onChange, bare = false }: SpellListViewProps) {
  const tabEdit = writable && mode === 'edit';
  const live = writable;
  /** Spells switched to edit mode with their own pencil (or because they were just added). */
  const [editing, setEditing] = useState<Set<string>>(() => new Set());
  const [dropping, setDropping] = useDropHighlight();
  const focus = useFocusNew();
  const nameField = useNameField(path);
  // Adding from the library is async, so it adds to the file as it is by then.
  const latest = useRef(file);
  useEffect(() => {
    latest.current = file;
  }, [file]);
  const lookup = useSpellLookup(file.spells);
  const shown = useMemo(() => file.spells.map((s) => resolveSpell(s, lookup)), [file.spells, lookup]);

  // A spell that was asked for (by a link `[[List#Spell]]`) is scrolled to and flashes once it is on screen.
  const root = useRef<HTMLDivElement>(null);
  const asked = useTableFocus((s) => s.pending[path]);
  useEffect(() => {
    // A one-spell card of a card index leaves requests for the other cards alone (they share the index's path).
    if (asked === undefined || (bare && !file.spells.some((s) => s.id === asked))) return;
    const frame = requestAnimationFrame(() => {
      const id = useTableFocus.getState().take(path);
      const el = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-spell-id]') ?? []).find(
        (e) => e.dataset.spellId === id,
      );
      if (!el) return;
      el.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      el.classList.remove('tables__card--shown');
      void el.offsetWidth;
      el.classList.add('tables__card--shown');
    });
    return () => cancelAnimationFrame(frame);
  }, [asked, path, file.spells.length]);

  const setEditingOf = (id: string, on: boolean) =>
    setEditing((all) => {
      const next = new Set(all);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const addNew = () => {
    const spell = newSpell(file);
    focus.request(`spell:${spell.id}`);
    setEditingOf(spell.id, true);
    onChange(addSpell(file, spell));
  };
  const addFromLibrary = () =>
    openSpellLibrary((entry: LibrarySpell) => {
      const spell = listedSpell(latest.current, entry);
      onChange(addSpell(latest.current, spell));
    });

  const carriesSheetSpell = (e: DragEvent) => live && e.dataTransfer.types.includes(SHEET_SPELL_DRAG_TYPE);
  const acceptsDrag = (e: DragEvent) =>
    live && (e.dataTransfer.types.includes(SPELL_DRAG_TYPE) || e.dataTransfer.types.includes(SHEET_SPELL_DRAG_TYPE));

  /** A card dropped on a card: swap (middle) or before / after it (edges); from another file or a stat sheet it is added. */
  const drop = (data: DataTransfer, onto?: { id: string; zone: DropZone }) => {
    const fromSheet = readSheetSpellDrag(data.getData(SHEET_SPELL_DRAG_TYPE));
    const dragged = readSpellDrag(data.getData(SPELL_DRAG_TYPE));
    if (fromSheet) {
      // The sheet's spell is copied here and links to the new card when the drag ends.
      const spell = listedSpell(file, fromSheet.spell);
      markSheetSpellLink(fromSheet.file, fromSheet.index, {
        file: path,
        spell: spell.id,
        ...libraryFallback(fromSheet.spell.link),
        sync: true,
      });
      const added = addSpell(file, spell);
      return onChange(onto ? dropSpell(added, spell.id, onto.id, onto.zone !== 'swap' && isAfter(onto.zone)) : added);
    }
    if (!dragged) return;
    if (dragged.file !== path) {
      // The file it came from removes it when the drag ends, so the spell is moved, not copied.
      const copy = listedSpell(file, dragged.spell);
      const keep = dragged.spell.link?.file ? { ...copy, link: dragged.spell.link } : copy;
      if (!droppedAsCopy(data) && dragged.file) markSpellMovedOut(dragged.file, dragged.spell.id);
      const added = addSpell(file, keep);
      return onChange(onto ? dropSpell(added, copy.id, onto.id, onto.zone !== 'swap' && isAfter(onto.zone)) : added);
    }
    if (droppedAsCopy(data)) {
      // Ctrl / Cmd within the list: a duplicate next to the card it was dropped on, or at the end.
      const dup = listedSpell(file, dragged.spell);
      const added = addSpell(file, dragged.spell.link?.file ? { ...dup, link: dragged.spell.link } : dup);
      return onChange(onto ? dropSpell(added, dup.id, onto.id, onto.zone === 'swap' || isAfter(onto.zone)) : added);
    }
    if (!onto) return onChange(moveSpell(file, dragged.spell.id, file.spells.length));
    if (onto.zone === 'swap') return onChange(swapSpells(file, dragged.spell.id, onto.id));
    onChange(dropSpell(file, dragged.spell.id, onto.id, isAfter(onto.zone)));
  };

  return (
    <div
      ref={root}
      className={`tables spell-list sheet sheet--${tabEdit ? 'edit' : 'view'}${dropping ? ' tables--drop' : ''}`}
      // Capture: the cards stop the event, but moving onto one must still clear the outline of the view.
      onDragOverCapture={(e) => {
        if (acceptsDrag(e)) setDropping(!(e.target instanceof Element && e.target.closest(OVER_CARD)));
      }}
      onDragOver={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = carriesSheetSpell(e) ? 'copy' : moveOrCopy(e);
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
              label="Spell list name"
              value={file.name}
              fallback={displayName(path)}
              editable={live}
              {...nameField}
              onChange={(name) => onChange({ ...file, name })}
              className="sheet__name"
            />
            <p className="sheet__subtitle text-muted">
              {file.spells.length === 1 ? '1 spell' : `${file.spells.length} spells`}
            </p>
          </div>
        </header>
      )}

      {file.spells.length === 0 ? (
        <p className="text-muted tables__empty">No spells yet.{live ? ' Add one with the buttons below.' : ''}</p>
      ) : (
        <ul className="tables__list spell-list__list">
          {file.spells.map((own, i) => (
            <SpellCard
              key={own.id}
              own={own}
              spell={shown[i]}
              lookup={lookup}
              filePath={path}
              tabEdit={tabEdit}
              editing={editing.has(own.id)}
              live={live}
              focus={focus}
              index={i}
              count={file.spells.length}
              onToggleEdit={() => setEditingOf(own.id, !editing.has(own.id))}
              onChange={(patch) => onChange(updateSpell(file, own.id, patch))}
              onMove={(by) => onChange(moveSpell(file, own.id, i + by))}
              onRemove={() => onChange(removeSpell(file, own.id))}
              acceptsDrag={acceptsDrag}
              carriesSheetSpell={carriesSheetSpell}
              onDrop={(data, zone) => drop(data, { id: own.id, zone })}
              onDragEnd={() => {
                if (takeSpellMovedOut(path, own.id)) onChange(removeSpell(latest.current, own.id));
              }}
            />
          ))}
        </ul>
      )}

      {live && !bare && (
        <div className="tables__adds">
          <button type="button" className="secondary-button" onClick={addNew}>
            <Icon name="plus" size={16} />
            Add spell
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

function isTextField(el: EventTarget): boolean {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

function SpellCard({
  own,
  spell,
  lookup,
  filePath,
  tabEdit,
  editing,
  live,
  focus,
  index,
  count,
  onToggleEdit,
  onChange,
  onMove,
  onRemove,
  acceptsDrag,
  carriesSheetSpell,
  onDrop,
  onDragEnd,
}: {
  /** The spell as stored in the file, and as shown (the content of its source when it is linked and updates). */
  own: ListedSpell;
  spell: ListedSpell;
  lookup: ReturnType<typeof useSpellLookup>;
  filePath: string;
  tabEdit: boolean;
  editing: boolean;
  live: boolean;
  focus: ReturnType<typeof useFocusNew>;
  index: number;
  count: number;
  onToggleEdit: () => void;
  onChange: (patch: Partial<ListedSpell>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  acceptsDrag: (e: DragEvent) => boolean;
  carriesSheetSpell: (e: DragEvent) => boolean;
  onDrop: (data: DataTransfer, zone: DropZone) => void;
  onDragEnd: () => void;
}) {
  const edit = tabEdit || (live && editing);
  const synced = isSynced(own);
  // A synced spell is edited at its source (a library or another file): the card says so and writes there.
  const source = synced ? sourceOf(own, lookup) : undefined;
  const fields = edit && (!synced || !!source);
  const change = (patch: Partial<ListedSpell>) => (source ? void writeSource(source, patch) : onChange(patch));
  const [target, setTarget] = useDropHighlight<DropZone>();
  const [naming, setNaming] = useState(false);
  const headRef = useRef<HTMLElement>(null);
  useTitleCentre(headRef);
  // Going into edit mode (or anything else) that changes the height of the card animates it, like a popup.
  const cardRef = useRef<HTMLElement>(null);
  useSmoothHeight(cardRef);
  const name = plainName(spell.name).trim() || 'Untitled spell';
  const details = spellDetailRows(spell);
  const rollKind = spellRollKind(spell);
  const draggingSelf = useRef(false);
  const [enlarged, setEnlarged] = useState(false);
  // Saving to the library (the bookmark or the menu) links the card to the entry it saved.
  const linkSaved = (scope: LibraryScope) => {
    if (own.link) return;
    onChange({ link: scope === 'global' ? globalLink(spell.name.trim()) : libraryLink(spell.name.trim()) });
  };
  const library = useSaveToLibrary<LibrarySpell>(spell, useSpellLibrary, linkSaved);
  /** The options of the `...` button; a right click on the card shows them too, with the *Library* submenu. */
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
    ...spellLinkItems(own, lookup, (next) => onChange({ ...next, link: next.link })),
    'separator' as const,
    { label: 'Move up', icon: 'chevron-up' as const, disabled: index === 0, onSelect: () => onMove(-1) },
    { label: 'Move down', icon: 'chevron-down' as const, disabled: index === count - 1, onSelect: () => onMove(1) },
    ...libraryEntries(library.items),
    'separator' as const,
    { label: 'Remove spell', icon: 'trash' as const, danger: true, onSelect: onRemove },
  ];

  const body = (
    <>
      {fields ? (
        <>
          <div className="spell__details-edit">
            <TextField
              label={`${name} ${rollKind}`}
              placeholder="Roll, e.g. 8d6"
              value={spell.damage ?? ''}
              invalid={!!spell.damage && !parseNotation(spell.damage).ok}
              editable
              onChange={(damage) => change({ damage: damage || undefined })}
              className="sheet__short-input"
            />
            {SPELL_DETAIL_KEYS.map((key) => (
              <TextField
                key={key}
                label={`${name} ${SPELL_DETAIL_LABELS[key].toLowerCase()}`}
                placeholder={SPELL_DETAIL_LABELS[key]}
                value={spell[key] ?? ''}
                editable
                onChange={(value) => change({ [key]: value || undefined })}
              />
            ))}
            <label className="sheet__inline">
              <input
                type="checkbox"
                checked={!!spell.concentration}
                onChange={(e) => change({ concentration: e.target.checked || undefined })}
              />
              Concentration
            </label>
          </div>
          <MarkdownField
            path={filePath}
            label={`${name} description`}
            placeholder="Description (markdown)"
            value={spell.description ?? ''}
            editable
            compact
            onChange={(description) => change({ description: description || undefined })}
          />
        </>
      ) : (
        <>
          {spell.damage && (
            <p className="spell-list__roll">
              <RollableNotation
                notation={spell.damage}
                label={`${name} · ${rollKind}`}
                name={`${spell.name} ${rollKind}`}
              />
            </p>
          )}
          {details.length > 0 && (
            <dl className="spell__details">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="spell-list__description">
            <MarkdownField
              path={filePath}
              label={`${name} description`}
              value={spell.description ?? ''}
              editable={false}
              empty="No description"
              compact
            />
          </div>
          {edit && synced && !source && (
            <p className="text-muted spell__linked-note">
              Updates from its source. Switch that off in the spell&apos;s menu to edit a copy.
            </p>
          )}
        </>
      )}
    </>
  );

  return (
    <li
      ref={cardRef as React.RefObject<HTMLLIElement>}
      data-editing={edit || undefined}
      className={`card tables__card spell-list__card${target ? ` tables__card--${target === 'swap' ? 'target' : `drop-${target}`}` : ''}`}
      aria-label={name}
      data-spell-id={own.id}
      tabIndex={-1}
      onContextMenu={(e) => {
        if (!live || e.defaultPrevented || isTextField(e.target)) return;
        e.preventDefault();
        openMenu({ x: e.clientX, y: e.clientY }, optionItems(), `${name} options`);
      }}
      onDragOver={(e) => {
        if (!acceptsDrag(e) || draggingSelf.current) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = carriesSheetSpell(e) ? 'copy' : moveOrCopy(e);
        setTarget(dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTarget(false);
      }}
      onDrop={(e) => {
        setTarget(false);
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onDrop(e.dataTransfer, dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
      }}
    >
      <header
        ref={headRef}
        className="tables__card-head"
        draggable={live && !naming}
        onFocus={(e) => isTextField(e.target) && setNaming(true)}
        onBlur={() => setNaming(false)}
        title={live ? 'Drag to reorder, into another spell list or onto a stat sheet' : undefined}
        onDragStart={(e) => {
          draggingSelf.current = true;
          e.dataTransfer.setData(SPELL_DRAG_TYPE, JSON.stringify({ file: filePath, spell: own }));
          e.dataTransfer.effectAllowed = 'copyMove';
        }}
        onDragEnd={() => {
          draggingSelf.current = false;
          onDragEnd();
        }}
      >
        <Icon name="scroll" size={16} className="card-index__lead" />
        {fields && (!source || nameEditable(source)) ? (
          <InlineField
            path={filePath}
            label="Spell name"
            className="card__title tables__name"
            value={spell.name}
            editable
            focusRef={focus.ref(`spell:${own.id}`)}
            onChange={(next) => change({ name: next })}
          />
        ) : live && !synced ? (
          <TitleField
            as="h3"
            label="Spell name"
            value={own.name}
            fallback={name}
            display={
              <>
                {own.name}
                <CardLinkTool kind="spell" link={own.link} inline />
              </>
            }
            editable
            multiline
            onChange={(next) => onChange({ name: next })}
            onCommit={() => setNaming(false)}
            className="card__title tables__name"
          />
        ) : (
          <h3 className="card__title tables__name">
            {own.link ? (
              <LinkedName kind="spells" link={own.link}>
                {name}
              </LinkedName>
            ) : (
              <InlineMarkdown path={filePath} text={spell.name} />
            )}
            <CardLinkTool kind="spell" link={own.link} inline />
          </h3>
        )}
        {fields && (!source || nameEditable(source)) && <CardLinkTool kind="spell" link={own.link} />}
        {fields ? (
          <span className="attack__field">
            <span className="text-muted">Level</span>
            <NumberField
              label={`${name} level`}
              value={spell.level}
              min={0}
              max={9}
              editable
              onChange={(level) => change({ level })}
            />
          </span>
        ) : (
          <span className="text-muted spell-list__level">{spellLevelLabel(spell.level)}</span>
        )}
        <CardEnlargeTool kind="spell" name={name} onEnlarge={() => setEnlarged(true)} />
        <CardOptionsTool
          kind="spell"
          name={name}
          live={live}
          items={optionItems}
          onDone={editing && !tabEdit ? onToggleEdit : undefined}
        />
      </header>

      {body}
      <Popup
        open={enlarged}
        maximised
        titleIcon="cards"
        title={name}
        onClose={() => setEnlarged(false)}
        headerActions={live && !tabEdit ? <PopupEditButton editing={editing} onToggle={onToggleEdit} /> : undefined}
      >
        {fields ? (
          <div className="card-index__large feature-library__editor">{body}</div>
        ) : (
          <div className="library-card" data-kind="spells">
            <EntryBody kind="spells" entry={spell} />
          </div>
        )}
      </Popup>
    </li>
  );
}
