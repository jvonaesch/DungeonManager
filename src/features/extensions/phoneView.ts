/**
 * The phone layout has one tab and no tab bar, so it remembers an open extension view (Bard) like it remembers the open
 * file, and opens it again next time. Kept apart from `extensionUi.ts` so the workspace store can use it without a cycle.
 * See docs/ui/Phone Layout.md#One tab
 */
export const EXTENSION_VIEW_COMPONENT = 'extensionView';

export interface ExtensionViewParams {
  extensionId: string;
  viewId: string;
}

const KEY = 'dm-phone-view';

export interface RememberedView extends ExtensionViewParams {
  title: string;
}

/** Remembers the view on screen (or, with null, that a file is on screen instead). */
export function rememberPhoneView(view: RememberedView | null): void {
  try {
    if (view) localStorage.setItem(KEY, JSON.stringify(view));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage may be unavailable (private mode): the view is just not remembered.
  }
}

export function recallPhoneView(): RememberedView | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<RememberedView> | null;
    return v && typeof v.extensionId === 'string' && typeof v.viewId === 'string'
      ? { extensionId: v.extensionId, viewId: v.viewId, title: typeof v.title === 'string' ? v.title : v.viewId }
      : null;
  } catch {
    return null;
  }
}
