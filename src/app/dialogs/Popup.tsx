import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../icons/Icon';

/**
 * A large modal popup with a title bar: used to enlarge previews of embedded files and the notes of a sheet.
 * Closes with Esc, the close button or a click on the backdrop. See docs/ui/Text View.md#Embeds
 */
export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      className="dialog popup"
      aria-label={title}
      onClose={onClose}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="popup__bar">
        <h2 className="popup__title">{title}</h2>
        <button type="button" className="icon-button icon-button--small" title="Close" onClick={onClose}>
          <Icon name="close" size={16} label="Close" />
        </button>
      </div>
      <div className="popup__body">{children}</div>
    </dialog>,
    document.body,
  );
}
