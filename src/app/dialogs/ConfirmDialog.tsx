import { useEffect, useRef } from 'react';
import { useConfirmStore } from './confirmStore';

/** Renders the request made with confirm() from confirmStore.ts. */
export function ConfirmDialog() {
  const request = useConfirmStore((s) => s.request);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (request && !dialog.open) dialog.showModal?.();
    if (!request && dialog.open) dialog.close?.();
  }, [request]);

  const answer = (ok: boolean) => {
    request?.resolve(ok);
    useConfirmStore.setState({ request: null });
  };

  return (
    <dialog
      ref={ref}
      className="dialog confirm"
      aria-labelledby="confirm-title"
      onClose={() => request && answer(false)}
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
            <button type="button" className="text-button" onClick={() => answer(false)} autoFocus={request.focusCancel}>
              {request.cancelLabel ?? 'Cancel'}
            </button>
            <button
              type="submit"
              className={request.danger ? 'danger-button' : 'mana-button'}
              autoFocus={!request.focusCancel}
            >
              {request.confirmLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
