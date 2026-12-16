import { create } from 'zustand';

/** In-app confirmation dialog (instead of window.confirm). See docs/ui/Window Layout.md#Dialogs */
export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  /** Label of the button that answers no (default "Cancel"). */
  cancelLabel?: string;
  danger?: boolean;
  /** The cancel button is the default action (focused, styled as the main button) instead of the confirm button. */
  defaultCancel?: boolean;
  /** A third button that dismisses the question without choosing: `choose()` then answers null. */
  dismissLabel?: string;
  resolve: (ok: boolean | null) => void;
}

export const useConfirmStore = create<{ request: ConfirmRequest | null }>(() => ({ request: null }));

export function confirm(options: Omit<ConfirmRequest, 'resolve' | 'dismissLabel'>): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.getState().request?.resolve(false);
    useConfirmStore.setState({ request: { ...options, resolve: (ok) => resolve(ok === true) } });
  });
}

/**
 * A question with two answers (confirm / cancel buttons) and a third button, `dismissLabel`, that backs out of the
 * whole action. Resolves true, false, or null for the dismissing button, Escape and a click on the backdrop.
 */
export function choose(options: Omit<ConfirmRequest, 'resolve'> & { dismissLabel: string }): Promise<boolean | null> {
  return new Promise((resolve) => {
    useConfirmStore.getState().request?.resolve(null);
    useConfirmStore.setState({ request: { ...options, resolve } });
  });
}
