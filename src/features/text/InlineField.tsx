import { lazy, Suspense } from 'react';
import { useLinkActions } from './linkActions';
import { InlineMarkdown } from './TextView';
import type { FocusHandle } from './InlineEditor';
import '../../styles/text.css';

// CodeMirror is loaded when the first field is edited, not with the app (like the Text view).
const InlineEditor = lazy(() => import('./InlineEditor'));

/**
 * A one-line text stored as a markdown string (names, notes of a row): the live-preview editor reduced to bold,
 * italic, strikethrough, code and links when `editable`, the rendered inline markdown otherwise (nothing when empty).
 * Plain text is valid markdown, so values written before stay as they are. See docs/ui/Markdown Fields.md#Inline fields
 */
export function InlineField({
  path = '',
  value,
  editable,
  onChange,
  onCommit,
  onEnter,
  onEscape,
  label,
  placeholder,
  className,
  focusRef,
  commitOnBlur,
  wrap,
}: {
  /** The file the text belongs to, so relative links resolve. */
  path?: string;
  value: string;
  editable: boolean;
  onChange?: (value: string) => void;
  onCommit?: (value: string) => void;
  /** Enter pressed, instead of `onCommit`, which then only runs when the field is left. */
  onEnter?: (value: string) => void;
  onEscape?: () => void;
  label: string;
  placeholder?: string;
  className?: string;
  /** E.g. to focus the name of a row that was just added (see `useFocusNew`). */
  focusRef?: (handle: FocusHandle | null) => void;
  /** Commit when the field is left too (default true); false for fields that add a row on Enter. */
  commitOnBlur?: boolean;
  /** Long text wraps onto more lines instead of scrolling sideways (entries of a table). */
  wrap?: boolean;
}) {
  const actions = useLinkActions(path, editable);
  if (!editable) {
    return value ? (
      <span className={className}>
        <InlineMarkdown path={path} text={value} />
      </span>
    ) : null;
  }
  return (
    <div className={`text-input inline-field ${className ?? ''}`}>
      <Suspense fallback={<span className="inline-field__loading">{value}</span>}>
        <InlineEditor
          path={path}
          text={value}
          actions={actions}
          onChange={onChange ?? (() => undefined)}
          onCommit={onCommit}
          onEnter={onEnter}
          onEscape={onEscape}
          label={label}
          placeholder={placeholder ?? label}
          focusRef={focusRef}
          commitOnBlur={commitOnBlur}
          wrap={wrap}
        />
      </Suspense>
    </div>
  );
}
