import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';

/**
 * A generic large popup: a modal dialog with a title, a close button (also Esc or a click on the backdrop) and
 * any content. Used to enlarge things that sit in a tile, like the notes of a sheet. Rendered into `<body>`, so the
 * styles of the place that opens it don't reach it. See docs/ui/Popup.md
 */
export function Popup({
  open,
  title,
  onClose,
  children,
  maximised = false,
  fit = false,
  narrow = false,
  footer,
  titleField,
  headerActions,
  titleIcon,
  titleNote,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Fills almost the whole window, for a card that is opened to be read. */
  maximised?: boolean;
  /** Only as large as its content (a random table), without the minimum height of the body. */
  fit?: boolean;
  /** As wide as its content (up to a modest maximum), for a small form. Implies `fit`. */
  narrow?: boolean;
  /** Buttons pinned to the bottom of the popup, below the scrolling body (save, cancel, add…). */
  footer?: ReactNode;
  /** Makes the title itself an input (e.g. the name of an entry being edited) instead of plain text. */
  /** Buttons in the header next to the close button, e.g. the Edit toggle of a card. */
  headerActions?: ReactNode;
  /** A small icon left of the title: `cards` for a card, `book` for a library entry. */
  titleIcon?: IconName;
  /** Muted text in brackets behind the title, e.g. which library an entry is from. */
  titleNote?: string;
  titleField?: { value: string; onChange: (value: string) => void; label: string; placeholder?: string };
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return createPortal(
    <dialog
      ref={ref}
      className={`dialog popup${maximised ? ' popup--maximised' : ''}${fit || narrow ? ' popup--fit' : ''}${narrow ? ' popup--narrow' : ''}`}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          <header className="popup__header">
            {titleField ? (
              <h2 className="popup__title popup__title--field">
                {titleIcon && <Icon name={titleIcon} size={22} className="popup__title-icon" />}
                <input
                  className="popup__title-input"
                  aria-label={titleField.label}
                  placeholder={titleField.placeholder}
                  value={titleField.value}
                  type="text"
                  name="popup-title"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  autoFocus
                  onChange={(e) => titleField.onChange(e.target.value)}
                />
              </h2>
            ) : (
              <h2 className="popup__title">
                {titleIcon && <Icon name={titleIcon} size={22} className="popup__title-icon" />}
                {title}
                {titleNote && <span className="popup__title-note">({titleNote})</span>}
              </h2>
            )}
            {headerActions}
            <button type="button" className="icon-button" title="Close" onClick={onClose}>
              <Icon name="close" label={`Close ${title}`} />
            </button>
          </header>
          <div className="popup__body">{children}</div>
          {footer && <footer className="popup__footer">{footer}</footer>}
        </>
      )}
    </dialog>,
    document.body,
  );
}
