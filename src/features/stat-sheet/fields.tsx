import { useId, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';
import { openMenu } from '../../app/menu/menuStore';
import { TAG_DRAG_TYPE, dropTag, readTagDrag } from './tagDrag';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import { useRoller } from '../dice/rollerStore';
import { formatNotation, parseNotation } from '../dice/notation';
import { useSettings } from '../settings/settingsStore';
import type { DiceRoll } from '../dice/dice';
import type { DeathSaves } from '../../types/statSheet';

/** Small form controls used by the Stat Sheet view. See docs/ui/Stat Sheet View.md#Controls */

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * A number that can be typed or changed with the up/down arrows (buttons or arrow keys).
 * Shows plain text when not editable.
 */
export function NumberField({
  label,
  value,
  onChange,
  editable,
  min = -999,
  max = 9999,
  className,
  blank = false,
  onClear,
  arrows = true,
  deferred = false,
}: {
  label: string;
  value: number;
  /** Shows an empty field (and "—" when locked) instead of the value, e.g. initiative not rolled yet. */
  blank?: boolean;
  onChange: (value: number) => void;
  /** When given, emptying the field clears the value (e.g. removes a participant's initiative). */
  onClear?: () => void;
  editable: boolean;
  min?: number;
  max?: number;
  className?: string;
  /** Shows the up / down buttons next to the field (the arrow keys work either way). */
  arrows?: boolean;
  /**
   * Typing only changes the field; the value is set on Enter or when leaving the field (the arrows still set it
   * at once). For values whose change has side effects, e.g. current HP: typing 43 over 50 must not pass 4.
   */
  deferred?: boolean;
}) {
  // While typing, keep the raw text so "-" or an empty field are possible on the way to a number. The draft
  // remembers the value it left behind; once the value changes from elsewhere (e.g. undo), the value shows again.
  const [draft, setDraft] = useState<{ text: string; value: number } | null>(null);
  const shown = draft && draft.value === value ? draft.text : blank ? '' : String(value);
  if (!editable) return <span className={`num-value ${className ?? ''}`}>{blank ? '—' : value}</span>;

  const commit = (next: number) => {
    const clamped = clamp(Math.round(next), min, max);
    onChange(clamped);
    return clamped;
  };
  /** Deferred fields: sets the typed number, if it is one. */
  const commitDraft = () => {
    if (deferred && draft && draft.value === value && /^-?\d+$/.test(draft.text.trim())) {
      const next = Number(draft.text);
      if (next !== value) commit(next);
    }
    setDraft(null);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (deferred && e.key === 'Enter') return commitDraft();
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    setDraft(null);
    commit(value + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1));
  };

  return (
    <span className={`num-field ${className ?? ''}`}>
      <input
        className="num-field__input"
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={shown}
        data-app-undo=""
        placeholder={blank ? '—' : undefined}
        size={Math.max(2, String(value).length)}
        onChange={(e) => {
          const text = e.target.value.replace('−', '-');
          if (onClear && text.trim() === '' && !blank) onClear();
          if (deferred) return setDraft({ text, value });
          setDraft({ text, value: /^-?\d+$/.test(text.trim()) ? commit(Number(text)) : value });
        }}
        onBlur={commitDraft}
        onKeyDown={onKeyDown}
      />
      {arrows && (
        <span className="num-field__arrows">
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Increase ${label}`}
            disabled={value >= max}
            onClick={() => commit(value + 1)}
          >
            <Icon name="chevron-up" size={12} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Decrease ${label}`}
            disabled={value <= min}
            onClick={() => commit(value - 1)}
          >
            <Icon name="chevron-down" size={12} />
          </button>
        </span>
      )}
    </span>
  );
}

/** Single-line text: an input in edit mode, plain text otherwise. */
export function TextField({
  label,
  value,
  onChange,
  editable,
  placeholder,
  className,
  invalid,
  inputRef,
  onCommit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  placeholder?: string;
  className?: string;
  invalid?: boolean;
  /** E.g. to focus the name of a row that was just added (see `useFocusNew`). */
  inputRef?: Ref<HTMLInputElement>;
  /** Called with the text when the field is left or Enter is pressed (e.g. to rename a new file after it). */
  onCommit?: (value: string) => void;
}) {
  if (!editable) return value ? <span className={className}>{value}</span> : null;
  return (
    <input
      ref={inputRef}
      className={`text-input ${className ?? ''}`}
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={value}
      placeholder={placeholder ?? label}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit && ((e) => onCommit(e.target.value))}
      onKeyDown={onCommit && ((e) => e.key === 'Enter' && onCommit(e.currentTarget.value))}
    />
  );
}

/** Multi-line text: a textarea in edit mode, paragraphs otherwise. */
export function TextArea({
  label,
  value,
  onChange,
  editable,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  placeholder?: string;
}) {
  if (!editable) return value ? <p className="sheet__prose">{value}</p> : null;
  return (
    <textarea
      className="text-input sheet__textarea"
      aria-label={label}
      value={value}
      placeholder={placeholder ?? label}
      rows={Math.min(8, Math.max(2, value.split('\n').length))}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** A value that opens the dice popup with its roll when clicked. */
export function Rollable({
  dice,
  label,
  name,
  children,
  className,
  onRolled,
  target,
  disabled,
  onDragStart,
  healing,
  onPress,
  spent,
}: {
  dice: DiceRoll;
  /** Caption in the dice popup, e.g. "Aria · Stealth". */
  label: string;
  /** Accessible name of what is rolled, e.g. "Stealth". */
  name: string;
  children: ReactNode;
  className?: string;
  /** Receives the total of the roll (and of rerolls in the popup), e.g. to enter it as initiative. */
  onRolled?: (total: number) => void;
  /** Shown in the popup when `onRolled` is set, e.g. "Entered as initiative". */
  target?: string;
  disabled?: boolean;
  /** Makes the button draggable (e.g. damage onto a target). */
  onDragStart?: (e: DragEvent<HTMLButtonElement>) => void;
  /** A healing roll: the button is green. */
  healing?: boolean;
  /** Called once per press of the button (not for rerolls in the popup). */
  onPress?: () => void;
  /** Greyed out (something is used up) but still works. */
  spent?: boolean;
}) {
  const notation = formatNotation(dice);
  return (
    <button
      type="button"
      className={`roll${healing ? ' roll--heal' : ''}${spent ? ' roll--spent' : ''} ${className ?? ''}`}
      disabled={disabled}
      draggable={onDragStart ? true : undefined}
      onDragStart={onDragStart}
      title={onDragStart ? `Roll ${notation}, or drag onto a target` : `Roll ${notation}`}
      aria-label={`Roll ${name}: ${notation}`}
      onClick={() => {
        onPress?.();
        useRoller
          .getState()
          .openRoller(dice, label, onRolled && Object.assign((total: number) => onRolled(total), { target }));
      }}
    >
      {children}
    </button>
  );
}

/** Dice notation from the file (e.g. damage "1d8+3"): clickable when it can be read, plain text otherwise. */
export function RollableNotation({
  notation,
  label,
  name,
  onDragStart,
  healing,
}: {
  notation: string;
  label: string;
  name: string;
  onDragStart?: (e: DragEvent<HTMLButtonElement>) => void;
  /** A healing roll: green button, with a minus sign only when the setting asks for it. */
  healing?: boolean;
}) {
  const parsed = parseNotation(notation);
  const showSign = useSettings((s) => s.showHealingSign);
  if (!parsed.ok) return <span className="text-muted">{notation || '—'}</span>;
  return (
    <Rollable dice={parsed.dice} label={label} name={name} onDragStart={onDragStart} healing={healing}>
      {healing && showSign ? `−${notation}` : notation}
    </Rollable>
  );
}

/** List of short strings shown as chips (status effects, proficiencies). */
export function TagList({
  label,
  items,
  onChange,
  editable,
  placeholder,
  empty,
  renderExtra,
  itemClassName,
  collapsed,
  showInput: inputShown,
  onInputDone,
  contextRemove,
  inlineAdd,
  dragFile,
  suggestions,
}: {
  label: string;
  /** Offered while typing a new entry (the game system's conditions for status effects). */
  suggestions?: readonly string[];
  /**
   * The file the list belongs to: chips can then be dragged to reorder them, onto another sheet's list of the same
   * name to copy them there (see `tagDrag.ts`).
   */
  dragFile?: string;
  items: string[];
  /**
   * Add new entries through a small round plus button after the last chip, which turns into a text chip. Replaces the
   * separate input row; works in view mode too. Enter adds and keeps typing, Escape or blur cancels or commits.
   */
  inlineAdd?: boolean;
  /** Right-clicking a chip opens a menu with Remove, also while the list is not editable (stat sheet view mode). */
  contextRemove?: boolean;
  onChange: (items: string[]) => void;
  editable: boolean;
  placeholder: string;
  empty?: string;
  /** Extra content inside a chip after its text, e.g. the rounds left of a status effect. */
  renderExtra?: (item: string) => ReactNode;
  /** Extra class names for a chip, e.g. for an expired status effect. */
  itemClassName?: (item: string) => string;
  /**
   * Hide the input behind a small icon button that expands it when pressed (status effects use a flask). The input
   * folds back once it loses focus or Escape is pressed.
   */
  collapsed?: { icon: IconName; title: string };
  /** Controlled input (the combatant button bar's flask): shown only while true, `onInputDone` on blur or Escape. */
  showInput?: boolean;
  onInputDone?: () => void;
}) {
  const [text, setText] = useState('');
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [dropAt, setDropAt] = useState<{ index: number; after: boolean } | null>(null);
  const drop = (e: DragEvent, index: number) => {
    const drag = dragFile ? readTagDrag(e.dataTransfer.getData(TAG_DRAG_TYPE)) : null;
    setDropAt(null);
    if (!dragFile || !drag || drag.label !== label) return;
    e.preventDefault();
    e.stopPropagation();
    const next = dropTag(items, index, drag, dragFile);
    if (next) onChange(next);
  };
  const add = () => {
    const value = text.trim();
    if (value && !items.includes(value)) onChange([...items, value]);
    setText('');
  };
  const controlled = inputShown !== undefined;
  const showInput = editable && !inlineAdd && (controlled ? inputShown : !collapsed || open);
  const done = () => (controlled ? onInputDone?.() : setOpen(false));

  return (
    <div className="tags">
      {items.length > 0 || inlineAdd ? (
        <ul
          className="tags__list"
          aria-label={label}
          {...(dragFile
            ? {
                onDragOver: (e: DragEvent) => {
                  if (!e.dataTransfer.types.includes(TAG_DRAG_TYPE)) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                },
                onDrop: (e: DragEvent) => drop(e, items.length - 1),
                onDragLeave: (e: DragEvent) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropAt(null);
                },
              }
            : {})}
        >
          {items.map((item, index) => (
            <li
              key={item}
              className={`tag ${itemClassName?.(item) ?? ''}${dropAt?.index === index ? (dropAt.after ? ' tag--drop-after' : ' tag--drop-before') : ''}`}
              {...(dragFile
                ? {
                    draggable: true,
                    onDragStart: (e: DragEvent) => {
                      e.dataTransfer.effectAllowed = 'copyMove';
                      e.dataTransfer.setData(TAG_DRAG_TYPE, JSON.stringify({ file: dragFile, label, item }));
                    },
                    onDragEnd: () => setDropAt(null),
                    onDragOver: (e: DragEvent) => {
                      if (!e.dataTransfer.types.includes(TAG_DRAG_TYPE)) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const box = e.currentTarget.getBoundingClientRect();
                      const after = e.clientX > box.left + box.width / 2;
                      setDropAt((cur) => (cur?.index === index && cur.after === after ? cur : { index, after }));
                    },
                    onDrop: (e: DragEvent) => drop(e, dropAt?.index === index && dropAt.after ? index : index - 1),
                  }
                : {})}
              {...(contextRemove
                ? {
                    onContextMenu: (e: MouseEvent) => {
                      e.preventDefault();
                      openMenu(
                        { x: e.clientX, y: e.clientY },
                        [
                          {
                            label: `Remove ${item}`,
                            icon: 'trash',
                            danger: true,
                            onSelect: () => onChange(items.filter((i) => i !== item)),
                          },
                        ],
                        `${item} options`,
                      );
                    },
                  }
                : {})}
            >
              <span>{item}</span>
              {renderExtra?.(item)}
              {editable && (
                <button
                  type="button"
                  className="tag__remove"
                  title={`Remove ${item}`}
                  onClick={() => onChange(items.filter((i) => i !== item))}
                >
                  <Icon name="close" size={12} label={`Remove ${item}`} />
                </button>
              )}
            </li>
          ))}
          {inlineAdd && (
            <li className={adding ? 'tag tag--input' : 'tags__plus'}>
              {adding ? (
                <input
                  className="tag__input"
                  aria-label={`Add to ${label.toLowerCase()}`}
                  placeholder={placeholder}
                  size={Math.max(8, text.length + 1)}
                  value={text}
                  autoFocus
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      add();
                    }
                    if (e.key === 'Escape') {
                      setText('');
                      setAdding(false);
                    }
                  }}
                  onBlur={() => {
                    add();
                    setAdding(false);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="tags__plus-button"
                  title={`Add to ${label.toLowerCase()}`}
                  onClick={() => setAdding(true)}
                >
                  <Icon name="plus" size={12} label={`Add to ${label.toLowerCase()}`} />
                </button>
              )}
            </li>
          )}
        </ul>
      ) : (
        !editable && empty && <p className="text-muted sheet__empty">{empty}</p>
      )}
      {editable && collapsed && !open && (
        <button
          type="button"
          className="icon-button icon-button--small tags__expand"
          title={collapsed.title}
          onClick={() => setOpen(true)}
        >
          <Icon name={collapsed.icon} size={16} label={collapsed.title} />
        </button>
      )}
      {showInput && (
        <input
          className="text-input tags__input"
          aria-label={`Add to ${label.toLowerCase()}`}
          placeholder={placeholder}
          list={suggestions?.length ? listId : undefined}
          value={text}
          autoFocus={!!collapsed || controlled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
            if (e.key === 'Escape' && (collapsed || controlled)) {
              setText('');
              done();
            }
          }}
          onBlur={() => {
            add();
            done();
          }}
        />
      )}
      {showInput && suggestions?.length ? (
        <datalist id={listId}>
          {suggestions
            .filter((s) => !items.includes(s))
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
      ) : null}
    </div>
  );
}

/** Small icon button for removing a row in edit mode. */
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="icon-button icon-button--small sheet__remove" title={label} onClick={onClick}>
      <Icon name="trash" size={14} label={label} />
    </button>
  );
}

/** Small icon button that ends editing a single row in view mode. */
export function DoneButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="icon-button icon-button--small sheet__done" title={label} onClick={onClick}>
      <Icon name="check" size={14} label={label} />
    </button>
  );
}

/** "+ Add …" button at the end of an editable list. */
export function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="text-button sheet__add" onClick={onClick}>
      <Icon name="plus" size={14} />
      {children}
    </button>
  );
}

/** Three success and three failure pips. Clicking a pip sets the count up to it, clicking the last one clears it. */
export function DeathSavesTrack({
  saves,
  editable,
  onChange,
  name = '',
}: {
  saves: DeathSaves;
  editable: boolean;
  /** Prefix for the accessible names when several tracks are on one page, e.g. "Aria". */
  name?: string;
  onChange: (saves: DeathSaves) => void;
}) {
  const row = (key: 'successes' | 'failures', label: string) => {
    const count = saves[key];
    return (
      <span
        className={`death-saves__row death-saves__row--${key}`}
        role="group"
        aria-label={`${name ? `${name} death save` : 'Death save'} ${key}: ${count} of 3`}
      >
        <span className="text-muted death-saves__label">{label}</span>
        {[0, 1, 2].map((i) => {
          const marked = i < count;
          return editable ? (
            <button
              key={i}
              type="button"
              className={`pip pip--${key}${marked ? ' pip--marked' : ''}`}
              aria-label={`${name ? `${name} ` : ''}${label} ${i + 1}`}
              aria-pressed={marked}
              onClick={() => onChange({ ...saves, [key]: marked && i === count - 1 ? i : i + 1 })}
            />
          ) : (
            <span key={i} className={`pip pip--${key}${marked ? ' pip--marked' : ''}`} />
          );
        })}
      </span>
    );
  };
  const status = saves.successes >= 3 ? 'Stable' : saves.failures >= 3 ? 'Dead' : null;
  return (
    <span className="death-saves">
      {row('successes', 'Successes')}
      {row('failures', 'Failures')}
      {status && (
        <strong className={`death-saves__status death-saves__status--${status.toLowerCase()}`}>{status}</strong>
      )}
      {editable && (
        // Always laid out (hidden while nothing is marked), so marking the first save does not change the size.
        <button
          type="button"
          className="text-button death-saves__reset"
          style={saves.successes > 0 || saves.failures > 0 ? undefined : { visibility: 'hidden' }}
          tabIndex={saves.successes > 0 || saves.failures > 0 ? undefined : -1}
          aria-hidden={saves.successes > 0 || saves.failures > 0 ? undefined : true}
          onClick={() => onChange({ successes: 0, failures: 0 })}
        >
          Reset
        </button>
      )}
    </span>
  );
}

/**
 * A row of pips for a limited resource (spell slots, ki points…): filled pips are used. Clicking a pip uses
 * everything up to it, clicking the last used one gives it back. Wraps into several rows when it is too wide.
 */
export function Pips({
  max,
  used,
  editable,
  name,
  label,
  onChange,
}: {
  max: number;
  used: number;
  editable: boolean;
  /** What one pip is, for the button labels: "a level 1 slot" → "Use a level 1 slot" / "Restore a level 1 slot". */
  name: string;
  /** Accessible label of the whole group. */
  label: string;
  onChange: (used: number) => void;
}) {
  return (
    <span className="pips" role="group" aria-label={label}>
      {Array.from({ length: max }, (_, i) => {
        const isUsed = i < used;
        return editable ? (
          <button
            key={i}
            type="button"
            className={`pip${isUsed ? ' pip--used' : ''}`}
            aria-label={isUsed ? `Restore ${name}` : `Use ${name}`}
            aria-pressed={isUsed}
            onClick={() => onChange(isUsed ? i : i + 1)}
          />
        ) : (
          <span key={i} className={`pip${isUsed ? ' pip--used' : ''}`} />
        );
      })}
    </span>
  );
}
