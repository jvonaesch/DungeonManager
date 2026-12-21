import { useState, type KeyboardEvent } from 'react';
import { AutocompleteInput } from '../../app/controls/AutocompleteInput';
import { Icon } from '../../icons/Icon';
import { Segmented } from '../../app/controls/Segmented';
import { useUi } from '../../app/uiStore';
import { NumberField } from '../stat-sheet/fields';
import { openSheetLibrary, type SheetOrigin } from '../library/libraryPicker';
import { useSheetLibrary } from '../library/sheetLibrary';
import { DRAG_TYPE, draggedPaths } from '../campaign/actions';
import type { StatSheet } from '../../types/statSheet';

/** What the add card adds: a library stat sheet (with where it comes from), a campaign file, or an ad-hoc name. */
export type AddSource =
  | { kind: 'library'; sheet: StatSheet; origin: SheetOrigin }
  | { kind: 'file'; path: string }
  | { kind: 'adhoc'; name: string };

type Mode = AddSource['kind'];

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * The card behind *Add participants* (initiative) and *Add members* (party). A switch picks where they come from:
 * **From library**, **From file** or **Ad hoc**. The row below always starts with the quantity, then the fields of
 * that choice, then **Add n** at the right end. See docs/ui/Initiative View.md#Adding participants
 */
export function AddSourceCard({
  title,
  files,
  hints,
  onAdd,
}: {
  /** The card's heading and accessible name, e.g. *Add participants*. */
  title: string;
  /** Campaign files the path field suggests (stat sheets, for the initiative also parties); null while loading. */
  files: { path: string; label: string }[] | null;
  hints: Record<Mode, string>;
  /** Adds `count` of the source (characters and parties once); the caller reports files it cannot add. */
  onAdd: (source: AddSource, count: number) => void | Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>('library');
  const [count, setCount] = useState(1);
  const [entryName, setEntryName] = useState('');
  const [picked, setPicked] = useState<{ sheet: StatSheet; origin: SheetOrigin } | null>(null);
  const [path, setPath] = useState('');
  const [name, setName] = useState('');
  const [dropping, setDropping] = useState(false);
  // Phones have no sidebar to drag files from: the path field (with its suggestions) is enough there.
  const phone = useUi((s) => s.phone);
  const campaignSheets = useSheetLibrary((s) => s.campaign);
  const globalSheets = useSheetLibrary((s) => s.global);
  // Saved stat sheets by name, the campaign library first (a name in both is listed once).
  const entryOptions = [...campaignSheets, ...globalSheets]
    .map((sheet) => sheet.name)
    .filter((name, i, all) => name.trim() && all.findIndex((n) => key(n) === key(name)) === i)
    .map((name) => ({ value: name }));

  /** The picked entry while its name is unchanged, else the saved library sheet of that name (campaign first). */
  const librarySheet = (): { sheet: StatSheet; origin: SheetOrigin } | null => {
    const typed = key(entryName);
    if (!typed) return null;
    if (picked && key(picked.sheet.name) === typed) return picked;
    const found = [...campaignSheets, ...globalSheets].find((s) => key(s.name) === typed);
    return found ? { sheet: found, origin: { from: 'library' } } : null;
  };

  const source: AddSource | null =
    mode === 'library'
      ? ((entry) => (entry ? { kind: 'library' as const, ...entry } : null))(librarySheet())
      : mode === 'file'
        ? path.trim()
          ? { kind: 'file', path: path.trim() }
          : null
        : name.trim()
          ? { kind: 'adhoc', name: name.trim() }
          : null;

  const add = async () => {
    if (!source) return;
    await onAdd(source, count);
    setCount(1);
    setEntryName('');
    setPicked(null);
    setPath('');
    setName('');
  };
  const onEnter = (e: KeyboardEvent) => e.key === 'Enter' && void add();

  return (
    <section className="card add-source" aria-label={title}>
      <h3 className="card__title">{title}</h3>
      <Segmented<Mode>
        label="Add from"
        value={mode}
        onChange={setMode}
        choices={[
          { value: 'library', label: 'From library' },
          { value: 'file', label: 'From file' },
          { value: 'adhoc', label: 'Ad hoc' },
        ]}
      />
      <div className="add-source__row">
        <span className="stat__inline">
          <span className="text-muted">Quantity</span>
          <NumberField label="Quantity" value={count} min={1} max={20} editable onChange={setCount} />
        </span>
        <div className="add-source__fields">
          {mode === 'library' && (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  openSheetLibrary((sheet, origin) => {
                    setPicked({ sheet, origin });
                    setEntryName(sheet.name);
                  }, 'Choose library entry')
                }
              >
                <Icon name="book" size={14} />
                Choose library entry…
              </button>
              <AutocompleteInput
                className="add-source__input"
                label="Library entry name"
                placeholder="Library entry name"
                value={entryName}
                onChange={setEntryName}
                options={entryOptions}
                onEnter={() => void add()}
              />
            </>
          )}
          {mode === 'file' && (
            <>
              {!phone && (
                <div
                  className={`add-source__drop${dropping ? ' add-source__drop--over' : ''}`}
                  aria-label="Drop a file here"
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                    // The card takes the file itself: the view around it would add it right away.
                    e.preventDefault();
                    e.stopPropagation();
                    // Copy, like the view: sidebar rows allow copy and move only, any other effect cancels the drop.
                    e.dataTransfer.dropEffect = 'copy';
                    setDropping(true);
                  }}
                  onDragLeave={() => setDropping(false)}
                  onDrop={(e) => {
                    setDropping(false);
                    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const [first] = draggedPaths(e.dataTransfer);
                    if (first) setPath(first);
                  }}
                >
                  <Icon name="file-plus" size={14} />
                  Drop a file here
                </div>
              )}
              <AutocompleteInput
                className="add-source__input"
                label="File path"
                placeholder="File path, e.g. characters/aria.json"
                value={path}
                onChange={setPath}
                options={files?.map((f) => ({ value: f.path, label: f.label })) ?? []}
                onEnter={() => void add()}
              />
            </>
          )}
          {mode === 'adhoc' && (
            <input
              className="text-input add-source__input"
              aria-label="Ad-hoc name"
              placeholder="Name, e.g. Bandit"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={onEnter}
            />
          )}
        </div>
        <button type="button" className="mana-button add-source__add" disabled={!source} onClick={() => void add()}>
          <Icon name="plus" size={14} />
          Add {count}
        </button>
      </div>
      <p className="text-muted add-source__hint">{hints[mode]}</p>
    </section>
  );
}
