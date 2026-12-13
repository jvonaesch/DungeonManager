import { useState } from 'react';
import { Icon } from '../../icons/Icon';
import { MarkdownField } from './MarkdownField';

/** A description of a single short line is shown as it is; anything longer folds. */
export const SHORT_DESCRIPTION = 120;
const FOLD_LINES = 4;

/** Whether a description is long enough to fold behind an expand button. */
export function isLongDescription(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > SHORT_DESCRIPTION || trimmed.split('\n').length > 1;
}

/** Whether a description is one short line (shown right under the name, with no expand button). */
export const isOneLiner = (text: string) => !!text.trim() && !isLongDescription(text);

/**
 * A rendered markdown description that folds when it is long: folded it shows the first few lines, with an expand
 * button below it that is part of the layout (it takes its own row, so it never covers anything). One short line is
 * shown whole. See docs/ui/Markdown Fields.md#Long descriptions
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
  return (
    <div className={`collapsible${long && !open ? ' collapsible--folded' : ''}`}>
      <div className="collapsible__body" style={long && !open ? { maxHeight: `${FOLD_LINES * 1.5}em` } : undefined}>
        <MarkdownField path={path} label={label} value={value} editable={false} compact={compact} />
      </div>
      {long && (
        <button
          type="button"
          className="text-button collapsible__toggle"
          aria-expanded={open}
          aria-label={`${open ? 'Collapse' : 'Expand'} ${label}`}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={12} />
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}
