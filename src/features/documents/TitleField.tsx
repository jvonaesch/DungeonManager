import { useCallback, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * The name at the top of a document (stat sheet, initiative, party, tables), also used for table names and rows
 * in the tables view (`as`). It reads as the heading; clicking it
 * (when the campaign is writable, in view and edit mode) swaps in an unframed input in the same font, with the
 * caret where it was clicked, so the title is edited where it is written. Enter or leaving the field ends
 * editing, Escape restores the name it had before. Tabbing
 * onto the title opens it too, with the caret at the end. See docs/concepts/Documents.md#Document titles
 */
export function TitleField({
  label,
  value,
  fallback,
  editable,
  onChange,
  onCommit,
  onEnter,
  inputRef,
  startEditing = false,
  multiline = false,
  as: Tag = 'h2',
  display,
  className,
  ...heading
}: {
  label: string;
  value: string;
  /** Shown (and used as placeholder) while the name is empty. */
  fallback: string;
  editable: boolean;
  onChange: (value: string) => void;
  /**
   * Called when editing ends, with the text and the name it had when editing started (e.g. to rename the file after
   * the name, see `useNameField`).
   */
  onCommit?: (value: string, before: string) => void;
  /** Called after Enter ended editing (e.g. to add the next row of a list and start typing in it). */
  onEnter?: () => void;
  inputRef?: (input: HTMLInputElement | null) => void;
  /** Open as an input right away (a file just created from the toolbar, whose name is selected). */
  startEditing?: boolean;
  /** The element that shows the text: a heading by default, or e.g. `span` for a line of text in a list. */
  /** Edit in a text area that wraps like the text does, instead of a one-line input (long entries in a list). */
  multiline?: boolean;
  as?: 'h2' | 'h3' | 'span';
  /** What the heading shows while it is not edited, instead of the plain text (e.g. the name as inline markdown). */
  display?: ReactNode;
} & Omit<HTMLAttributes<HTMLHeadingElement>, 'onChange'>) {
  const [editing, setEditing] = useState(editable && startEditing);
  /** Caret offset from the click; null selects nothing special (the input's own ref may select all). */
  const caret = useRef<number | null>(null);
  const before = useRef(value);
  const done = useRef(false);
  /** Set while a pointer presses the heading, so the focus it gives does not open editing before the click. */
  const pointer = useRef(false);

  const placeCaret = useCallback(
    (input: Field | null) => {
      if (input && caret.current !== null) {
        input.focus();
        const at = Math.min(caret.current, input.value.length);
        input.setSelectionRange(at, at);
        caret.current = null;
      }
      inputRef?.(input as HTMLInputElement | null);
    },
    [inputRef],
  );

  const finish = (text: string) => {
    if (done.current) return;
    done.current = true;
    setEditing(false);
    onCommit?.(text, before.current);
  };

  const onKeyDown = (e: KeyboardEvent<Field>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      finish(e.currentTarget.value);
      onEnter?.();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onChange(before.current);
      finish(before.current);
    }
  };

  if (editable && editing)
    return (
      <Tag className={`title-field title-field--editing ${className ?? ''}`}>
        {/* Invisible copy of the text that gives the heading the text's width, so nothing around it moves. */}
        <span className="title-field__sizer" aria-hidden="true">
          {value || fallback}
        </span>
        {multiline ? (
          <textarea
            ref={placeCaret}
            className="title-field__input title-field__input--multiline"
            rows={1}
            aria-label={label}
            value={value}
            placeholder={fallback}
            spellCheck={false}
            onChange={(e) => onChange(e.target.value.replace(/\r?\n/g, ' '))}
            onBlur={(e) => finish(e.target.value)}
            onKeyDown={onKeyDown}
          />
        ) : (
          <input
            ref={placeCaret}
            className="title-field__input"
            size={1}
            aria-label={label}
            value={value}
            placeholder={fallback}
            spellCheck={false}
            onChange={(e) => onChange(e.target.value)}
            onBlur={(e) => finish(e.target.value)}
            onKeyDown={onKeyDown}
          />
        )}
      </Tag>
    );

  const start = (at: number) => {
    caret.current = at;
    before.current = value;
    done.current = false;
    setEditing(true);
  };

  return (
    <Tag
      {...heading}
      className={`title-field ${editable ? 'title-field--editable' : ''} ${className ?? ''}`}
      // Reached with Tab, the title opens like a text field would; a click opens it in onClick at the clicked spot.
      tabIndex={editable ? 0 : undefined}
      onPointerDown={editable ? () => (pointer.current = true) : undefined}
      onBlur={() => (pointer.current = false)}
      onFocus={
        editable
          ? () => {
              if (!pointer.current) start(value.length);
            }
          : undefined
      }
      onClick={
        editable
          ? (e) => {
              // A link in the shown name opens (or is followed) instead of editing.
              if (e.target instanceof Element && e.target.closest('a')) return;
              pointer.current = false;
              start(value ? caretOffset(e.clientX, e.clientY, e.currentTarget, value.length) : 0);
            }
          : undefined
      }
    >
      {(value.trim() && display) || value.trim() || fallback}
    </Tag>
  );
}

/** Character offset of the point (x, y) inside `heading`'s text, or its end when the browser cannot tell. */
function caretOffset(x: number, y: number, heading: HTMLElement, length: number): number {
  const doc = heading.ownerDocument as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const pos = doc.caretPositionFromPoint?.(x, y);
  if (pos && heading.contains(pos.offsetNode)) return Math.min(pos.offset, length);
  const range = doc.caretRangeFromPoint?.(x, y);
  if (range && heading.contains(range.startContainer)) return Math.min(range.startOffset, length);
  return length;
}
