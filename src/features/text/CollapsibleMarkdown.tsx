import { useState } from 'react';
import { Icon } from '../../icons/Icon';
import { MarkdownField } from './MarkdownField';

/** A description of a single short line is shown as it is; anything longer folds. */
export const SHORT_DESCRIPTION = 120;

/** Whether a description is long enough to fold behind an expand button. */
export function isLongDescription(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > SHORT_DESCRIPTION || trimmed.split('\n').length > 1;
}

/** Whether a description is one short line (shown right under the name, with no expand button). */
export const isOneLiner = (text: string) => !!text.trim() && !isLongDescription(text);

/** The first line of a markdown text as plain words, for the folded row. */
export function firstLine(text: string): string {
  const line = text.split('\n').find((l) => l.trim() && !/^[\s|:-]+$/.test(l)) ?? '';
  return line
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/, '')
    .replace(/[*_`~|]/g, ' ')
    .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A rendered markdown description that folds when it is long: folded it is one row with a chevron and the first line;
 * expanded it renders the whole markdown (lists, tables, headings), like a spell or feature. One short line is shown
 * whole. See docs/ui/Markdown Fields.md#Long descriptions
 */
export function CollapsibleMarkdown({
  path,
  value,
  label,
  compact = true,
  startOpen = false,
}: {
  path?: string;
  value: string;
  label: string;
  compact?: boolean;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const long = isLongDescription(value);
  if (!long) return <MarkdownField path={path} label={label} value={value} editable={false} compact={compact} />;
  return (
    <div className={`collapsible${open ? ' collapsible--open' : ''}`}>
      <button
        type="button"
        className="collapsible__toggle"
        aria-expanded={open}
        aria-label={`${open ? 'Collapse' : 'Expand'} ${label}`}
        onClick={() => setOpen(!open)}
      >
        <Icon name="chevron-right" size={12} className="icon spell__chevron" />
        {!open && <span className="collapsible__preview text-muted">{firstLine(value)}</span>}
      </button>
      {open && (
        <div className="collapsible__body">
          <MarkdownField path={path} label={label} value={value} editable={false} compact={compact} />
        </div>
      )}
    </div>
  );
}
