import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { MarkdownField } from './MarkdownField';

/** Whether a description has more than one line of text (then it always folds). */
export const isMultiLine = (text: string) => text.trim().includes('\n');

/**
 * Whether the rendered markdown in `el` is a single line of text: one block whose height is at most one line of its
 * own line height. Measured in the browser (the width of the card decides), never from the number of characters.
 * Without layout (tests) nothing is measured and everything counts as one line.
 */
export function rendersOnOneLine(el: HTMLElement): boolean {
  const blocks = el.querySelector('.text__body')?.children;
  if (!blocks || blocks.length === 0) return true;
  if (blocks.length > 1) return false;
  const block = blocks[0];
  const height = block.getBoundingClientRect().height;
  const lineHeight = parseFloat(getComputedStyle(block).lineHeight);
  if (!height || !lineHeight) return true;
  return height <= lineHeight * 1.5;
}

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
 * A rendered markdown description of an item. A description that renders on a single line is shown whole, right
 * under the name (measured, so a short text in a narrow card that wraps still folds); every other one folds: one row
 * with a chevron and the first line, expanded it renders the whole markdown (lists, tables, headings) like a spell or
 * feature. See docs/ui/Markdown Fields.md#Long descriptions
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
  const multi = isMultiLine(value);
  const [oneLine, setOneLine] = useState(true);
  const probe = useRef<HTMLDivElement>(null);
  const field = <MarkdownField path={path} label={label} value={value} editable={false} compact={compact} />;
  // A single line is rendered once to measure it (kept hidden while the text is folded, so a resize can unfold it).
  useLayoutEffect(() => {
    const el = probe.current;
    // While unfolded the text is narrower (indented), so it is not measured then.
    if (multi || open || !el) return;
    const measure = () => setOneLine(rendersOnOneLine(el));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [multi, open, value]);
  const folded = multi || !oneLine;
  const hidden = folded && !open;
  return (
    <div className={`collapsible${open ? ' collapsible--open' : ''}`}>
      {folded && (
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
      )}
      {multi ? (
        open && <div className="collapsible__body">{field}</div>
      ) : (
        <div
          ref={probe}
          className={folded ? (open ? 'collapsible__body' : 'collapsible__probe') : undefined}
          aria-hidden={hidden || undefined}
        >
          {field}
        </div>
      )}
    </div>
  );
}
