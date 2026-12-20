import type { HTMLAttributes, ReactNode } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { InlinePreview } from '../text/TextView';
import { MarkdownField } from '../text/MarkdownField';

/**
 * One result of a library search: the SRD (D&D 5e) and the sources of extensions (Steel Compendium) show the same
 * row. It holds the name, a muted line (where it is from, what it is) and a preview of the text; pressing it opens a
 * popup with the whole text and the actions. See docs/ui/Library.md#Search results
 */
export function SearchResultRow({
  name,
  line,
  preview,
  description,
  details,
  status,
  expanded,
  onToggle,
  actions,
  menu,
  dragProps,
}: {
  name: string;
  /** Parts of the line after the name, joined with ` · ` (empty parts are left out). */
  line: string[];
  /** One-line preview under the name. */
  preview?: string;
  /** Markdown text of the popup. */
  description?: string;
  /** More content of the popup, below the text (e.g. a creature's abilities). */
  details?: ReactNode;
  /** Shown instead of the preview while the entry loads or when it failed. */
  status?: 'loading' | { error: string };
  expanded: boolean;
  onToggle: () => void;
  /** The buttons of the popup; null while the entry is not loaded. */
  actions: ReactNode;
  /** Right-click menu, when the entry is loaded. */
  menu?: () => MenuEntry[] | Promise<MenuEntry[]>;
  /** Drag handlers, when the result can be dragged (the library tab) and is loaded. */
  dragProps?: HTMLAttributes<HTMLLIElement>;
}) {
  const text = line.filter(Boolean).join(' · ');
  return (
    <li
      className="srd-search__item"
      {...dragProps}
      onContextMenu={(e) => {
        if (!menu) return;
        e.preventDefault();
        const at = { x: e.clientX, y: e.clientY };
        void Promise.resolve(menu()).then((entries) => entries.length && openMenu(at, entries, `${name} options`));
      }}
    >
      <button type="button" className="feature-library__pick" aria-haspopup="dialog" onClick={onToggle}>
        <span className="feature-library__name">
          <strong>{name}</strong>
          {text && <span className="text-muted"> · {text}</span>}
        </span>
        {preview && (
          <span className="feature-library__description text-muted">
            <InlinePreview text={preview} />
          </span>
        )}
        {status && typeof status === 'object' && <span className="text-muted">Could not load the details.</span>}
      </button>
      {expanded && (
        <Popup open title={name} onClose={onToggle} footer={<div className="srd-search__actions">{actions}</div>}>
          {text && <p className="text-muted">{text}</p>}
          {status === 'loading' && (
            <p className="text-muted" role="status">
              Loading…
            </p>
          )}
          {status && typeof status === 'object' && (
            <p className="feature-library__error" role="alert">
              Could not load it ({status.error}).
            </p>
          )}
          {description !== undefined && (
            <MarkdownField label={`${name} description`} value={description} editable={false} />
          )}
          {details}
        </Popup>
      )}
    </li>
  );
}
