import { REVEAL_ANIMATION } from './useSmoothHeight';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Whether motion is on (the page's `--duration` is not 0). */
function motionOn(): boolean {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--duration')) > 0;
}

/**
 * A widget that exists only in one mode (the edit-only toggles of an item card, the remove button of a table row): when
 * `show` turns on it enlarges in, when it turns off it shrinks out and is then removed, over `--duration` × 2 (no animation
 * with reduced motion, where `--duration` is 0). Not for widgets that have a counterpart in the other mode (the dice
 * button and the die field of a random table): they swap instead. Starts in the state `show` has on the first render
 * without animating. The last content is kept while shrinking out, as the parent may have dropped it already.
 * See docs/ui/Popup.md#Smooth resizing
 */
export function Reveal({
  show,
  children,
  className = '',
  block,
}: {
  show: boolean;
  children: ReactNode;
  className?: string;
  /** A full-width widget (a hint line): it grows in height only, over its whole width, instead of growing from a point. */
  block?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [mounted, setMounted] = useState(show);
  // The last content, kept while shrinking out (state adjusted during render, see react.dev "You might not need an effect").
  const [kept, setKept] = useState(children);
  const first = useRef(true);
  if (show && kept !== children) setKept(children);
  if (show && !mounted) setMounted(true);
  const animated = motionOn();
  if (!show && mounted && !animated) setMounted(false);
  useEffect(() => {
    const el = ref.current;
    const wasFirst = first.current;
    first.current = false;
    if ((wasFirst && show) || !el || typeof el.animate !== 'function') return;
    const duration = parseFloat(getComputedStyle(el).getPropertyValue('--duration')) * 2;
    if (!duration) return;
    const box = el.getBoundingClientRect();
    // The flex gap the closed widget would still leave is taken back with a negative margin, so nothing jumps when
    // it is removed (or appears): the closed state has the layout of no widget at all.
    const parent = getComputedStyle(el.parentElement ?? el);
    const column = parent.flexDirection.startsWith('column');
    const gap = parseFloat(column ? parent.rowGap : parent.columnGap) || 0;
    const margin = column ? 'marginTop' : 'marginLeft';
    // The text keeps its size (no scaling): the box only opens up, clipped, so no scroll bar can show.
    const closed = {
      ...(block ? {} : { width: '0px' }),
      height: '0px',
      opacity: 0,
      overflow: 'hidden',
      [margin]: `${-gap}px`,
    };
    const open = {
      [margin]: '0px',
      ...(block ? {} : { width: `${box.width}px` }),
      height: `${box.height}px`,
      opacity: 1,
      overflow: 'hidden',
    };
    const animation = el.animate(show ? [closed, open] : [open, closed], {
      id: REVEAL_ANIMATION,
      // Shrinking out stays shrunk until React has removed the widget, else it shows full size for a frame.
      fill: show ? 'none' : 'forwards',
      duration,
      easing: 'cubic-bezier(0.2, 0, 0, 1)',
    });
    if (!show) animation.addEventListener('finish', () => setMounted(false));
    return () => animation.cancel();
  }, [show, mounted]);
  if (!mounted) return null;
  return (
    <span ref={ref} className={`reveal${block ? ' reveal--block' : ''} ${className}`.trim()}>
      {show ? children : kept}
    </span>
  );
}
