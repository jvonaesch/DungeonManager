import { lazy, Suspense } from 'react';
import { useLinkActions } from './linkActions';
import { Rendered } from './TextView';
import '../../styles/text.css';

// CodeMirror is loaded when the first field is edited, not with the app (like the Text view).
const LiveEditor = lazy(() => import('./LiveEditor'));

/**
 * A description text stored as a markdown string: the live-preview editor of the Text view when `editable`, the
 * rendered markdown otherwise (nothing when empty, unless `empty` is given). Plain text is valid markdown, so values
 * written before stay as they are. Used by the notes, feature and spell descriptions, and the library dialog.
 * See docs/ui/Markdown Fields.md
 */
export function MarkdownField({
  path = '',
  value,
  editable,
  onChange,
  label,
  placeholder,
  empty,
  compact = false,
}: {
  /** The file the text belongs to, so relative links resolve; empty for text outside a file (library). */
  path?: string;
  value: string;
  editable: boolean;
  onChange?: (value: string) => void;
  label: string;
  placeholder?: string;
  /** Shown instead of nothing when a read-only value is empty. */
  empty?: string;
  /** Smaller text, for descriptions inside a folded row. */
  compact?: boolean;
}) {
  const actions = useLinkActions(path, editable);
  const className = compact ? 'markdown-field markdown-field--compact' : 'markdown-field';
  if (!editable) {
    if (!value) return empty ? <p className="text-muted">{empty}</p> : null;
    return (
      <div className={className}>
        <Rendered path={path} text={value} actions={actions} scroll={false} />
      </div>
    );
  }
  return (
    <div className={className}>
      <Suspense fallback={<div className="text__editor text__editor--loading" aria-busy="true" />}>
        <LiveEditor
          path={path}
          text={value}
          actions={actions}
          onChange={onChange ?? (() => undefined)}
          label={label}
          placeholder={placeholder ?? label}
        />
      </Suspense>
    </div>
  );
}
