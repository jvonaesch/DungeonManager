import { create } from 'zustand';

/** In-app confirmation dialog (instead of window.confirm). See docs/ui/Window Layout.md#Dialogs */
export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  /** Label of the button that answers no (default "Cancel"). */
  cancelLabel?: string;
  danger?: boolean;
  /** Focus Cancel instead of the confirm button, so a stray Enter does not confirm. */
  focusCancel?: boolean;
  resolve: (ok: boolean) => void;
}

export const useConfirmStore = create<{ request: ConfirmRequest | null }>(() => ({ request: null }));

export function confirm(options: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.getState().request?.resolve(false);
    useConfirmStore.setState({ request: { ...options, resolve } });
  });
}
