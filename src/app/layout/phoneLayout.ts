/**
 * The phone layout: below this width the toolbar and sidebar column disappear, one tab fills the screen
 * and floating buttons sit at the bottom. See docs/ui/Phone Layout.md
 */
export const PHONE_QUERY = '(width < 700px)';

export function isPhoneViewport(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(PHONE_QUERY).matches;
}
