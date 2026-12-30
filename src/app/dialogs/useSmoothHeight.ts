import { useEffect, type RefObject } from 'react';
import { motionDuration } from './motionDuration';

/** The id of the animations of `Reveal`, which a box that animates its height leaves alone. */
export const REVEAL_ANIMATION = 'reveal';
/** The id of the height animations made here: a box that contains one follows it instead of starting its own. */
const SMOOTH_ANIMATION = 'smooth-height';

/**
 * Smooth resizing: when the height of `el` changes because of what is inside it (a field that wraps onto more lines,
 * a row of rolled dice, a status effect added to a card, the body of a popup changing), it animates from the old height
 * to the new one, so everything below it slides along instead of jumping. Not with reduced motion (`--duration` is 0
 * then). Returns the function that stops it. Cards get it from `smoothCards.ts`, popups from `Popup`.
 */
/** The height every box in use has when nothing is animating (the boxes of a row look at each other's). */
const settledHeights = new WeakMap<HTMLElement, { height: number }>();

export function smoothHeight(el: HTMLElement): () => void {
  if (typeof ResizeObserver === 'undefined' || typeof el.animate !== 'function') return () => {};
  const state = { height: el.getBoundingClientRect().height };
  settledHeights.set(el, state);
  const observer = new ResizeObserver(() => {
    // While the animation runs the height is the animated one: nothing to learn from it.
    if (el.getAnimations().length) return;
    // A box that is as tall as the tallest one of its row (a stretched grid or flex item) changes with its row-mates, and
    // they with it: they all animate together from their old to their new height, in one go, never one after the other.
    const stretched = stretchedByRow(el);
    // A widget (`Reveal`) or a box inside (a card in a popup) changes the height by itself, frame by frame: just follow it.
    // For a stretched box that includes a widget of a row-mate, which drives the whole row frame by frame.
    const scope = stretched && el.parentElement ? el.parentElement : el;
    if (scope.getAnimations({ subtree: true }).some((a) => a.id === REVEAL_ANIMATION || a.id === SMOOTH_ANIMATION)) {
      state.height = el.getBoundingClientRect().height;
      return;
    }
    const group = stretched
      ? [...(el.parentElement?.children ?? [])].filter(
          (c): c is HTMLElement => c instanceof HTMLElement && settledHeights.has(c),
        )
      : [el];
    for (const box of group) resize(box);
  });
  observer.observe(el);
  return () => {
    observer.disconnect();
    settledHeights.delete(el);
  };
}

/** Animates one box from the height it settled at to the height it has now. */
function resize(el: HTMLElement) {
  const state = settledHeights.get(el);
  if (!state || el.getAnimations().length) return;
  const after = el.getBoundingClientRect().height;
  const before = state.height;
  state.height = after;
  const duration = motionDuration(el) * 2;
  if (!duration || Math.abs(before - after) < 0.5 || before <= 0) return;
  const release = muteScrollbars(el);
  const animation = el.animate(
    [
      { height: `${before}px`, overflow: 'hidden' },
      { height: `${after}px`, overflow: 'hidden' },
    ],
    { id: SMOOTH_ANIMATION, duration, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  );
  // The content may have changed again meanwhile: the box then ends at whatever its natural height is.
  animation.addEventListener('cancel', release);
  animation.addEventListener('finish', () => {
    release();
    state.height = el.getBoundingClientRect().height;
  });
}

/** Whether the height of the element comes from the row it is in (a stretched grid or row-flex item). */
function stretchedByRow(el: HTMLElement): boolean {
  const parent = el.parentElement;
  if (!parent) return false;
  const p = getComputedStyle(parent);
  const row =
    p.display.includes('grid') ||
    ((p.display === 'flex' || p.display === 'inline-flex') && !p.flexDirection.startsWith('column'));
  if (!row) return false;
  const self = getComputedStyle(el).alignSelf;
  const align = self === 'auto' ? p.alignItems : self;
  return align === 'normal' || align === 'stretch';
}

/** `smoothHeight` for the element of a ref (a popup, the text box of the dice roller). */
export function useSmoothHeight(box: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = box.current;
    return el ? smoothHeight(el) : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Hides the scrollbars of the box, its ancestors and its descendants that don't need one at the final size (measured now,
 * the layout already has it), so a scrollbar doesn't flash up while the box is in between. Returns the undo.
 * Scrollbars that are needed at the end are left alone.
 */
function muteScrollbars(el: HTMLElement): () => void {
  const muted: HTMLElement[] = [];
  const consider = (node: HTMLElement) => {
    if (node.style.overflowY === 'hidden') return;
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight <= node.clientHeight + 1) {
      node.style.overflowY = 'hidden';
      muted.push(node);
    }
  };
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement) consider(node);
  el.querySelectorAll<HTMLElement>('*').forEach(consider);
  return () => muted.forEach((node) => (node.style.overflowY = ''));
}
