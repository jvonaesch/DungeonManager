import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../icons/Icon';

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
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Fills almost the whole window, for a card that is opened to be read. */
  maximised?: boolean;
  /** Buttons pinned to the bottom of the popup, below the scrolling body (save, cancel, add…). */
  footer?: ReactNode;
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
      className={maximised ? 'dialog popup popup--maximised' : 'dialog popup'}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          <header className="popup__header">
            <h2 className="popup__title">{title}</h2>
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
