import { useEffect, useRef } from 'react';
import { useConfirmStore } from './confirmStore';

/**
 * Renders the request made with confirm() from confirmStore.ts.
 * The confirm button is the default action: it has the focus, so Enter confirms (also for deletions). With
 * `defaultCancel` the cancel button is the default instead (a choice between two answers, not a confirmation).
 */
export function ConfirmDialog() {
  const request = useConfirmStore((s) => s.request);
  const ref = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (request && !dialog.open) dialog.showModal?.();
    if (!request && dialog.open) dialog.close?.();
    if (!request) return;
    // showModal() focuses the first button (Cancel), because React does not render the autofocus attribute.
    const focusDefault = () => {
      if (dialog.contains(document.activeElement) && document.activeElement !== dialog) return;
      (request.defaultCancel ? cancelRef : confirmRef).current?.focus();
    };
    (request.defaultCancel ? cancelRef : confirmRef).current?.focus();
    // A confirmation right after a file picker (importing a file) opens before the window has its focus back; the
    // browser then restores the focus outside the dialog. Move it to the default button once more.
    const frame = requestAnimationFrame(focusDefault);
    window.addEventListener('focus', focusDefault);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('focus', focusDefault);
    };
  }, [request]);

  const answer = (ok: boolean | null) => {
    request?.resolve(ok);
    useConfirmStore.setState({ request: null });
  };

  return (
    <dialog
      ref={ref}
      className="dialog confirm"
      aria-labelledby="confirm-title"
      onClose={() => request && answer(request.dismissLabel ? null : false)}
    >
      {request && (
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            answer(true);
          }}
        >
          <h2 id="confirm-title">{request.title}</h2>
          <p>{request.message}</p>
          <div className="dialog__actions">
            {request.dismissLabel && (
              <button type="button" className="text-button" onClick={() => answer(null)}>
                {request.dismissLabel}
              </button>
            )}
            <button
              ref={cancelRef}
              type="button"
              className={request.defaultCancel ? 'mana-button' : 'text-button'}
              onClick={() => answer(false)}
            >
              {request.cancelLabel ?? 'Cancel'}
            </button>
            <button
              ref={confirmRef}
              type="submit"
              className={request.defaultCancel ? 'text-button' : request.danger ? 'danger-button' : 'mana-button'}
            >
              {request.confirmLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
