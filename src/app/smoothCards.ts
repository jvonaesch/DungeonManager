import { smoothHeight } from './dialogs/useSmoothHeight';

/**
 * Every card resizes smoothly when its height changes (a status effect added to an initiative card, a field toggled, a
 * hint appearing), with motion enabled. This is the standard for **all** cards: they get it from here by their class,
 * nothing has to be added to a card's own code. A new kind of card only has to carry one of `CARD_SELECTOR`.
 * Started once from `App.tsx`. See docs/ui/Popup.md#Smooth resizing
 */
export const CARD_SELECTOR = '.card, .combatant';

export function installSmoothCards(root: HTMLElement = document.body): () => void {
  const stops = new Map<Element, () => void>();
  const attach = (el: Element) => {
    if (el instanceof HTMLElement && !stops.has(el)) stops.set(el, smoothHeight(el));
  };
  const detach = (el: Element) => {
    stops.get(el)?.();
    stops.delete(el);
  };
  const each = (node: Node, fn: (el: Element) => void) => {
    if (!(node instanceof Element)) return;
    if (node.matches(CARD_SELECTOR)) fn(node);
    node.querySelectorAll(CARD_SELECTOR).forEach(fn);
  };
  each(root, attach);
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      r.removedNodes.forEach((n) => each(n, (el) => !el.isConnected && detach(el)));
      r.addedNodes.forEach((n) => each(n, attach));
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    stops.forEach((stop) => stop());
    stops.clear();
  };
}
