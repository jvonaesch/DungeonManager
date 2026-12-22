import { currentEnv, isAppleMobile } from '../features/campaign/browserSupport';

const HOLD_MS = 500;
const MOVE_TOLERANCE = 10;

/** Not on text being edited: there a long press selects words and shows the system's own menu. */
function isTextTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element && !!target.closest('input, textarea, select, [contenteditable="true"], .cm-content')
  );
}

/**
 * Safari on iPhone and iPad sends no `contextmenu` event for a long press, so every right-click menu of the app
 * would be out of reach by touch. This turns a still touch held for half a second into that event, which the
 * app's menus already handle. The click that follows the release is swallowed. See docs/ui/Window Layout.md#Menus
 */
export function installLongPressContextMenu(target: Window = window): () => void {
  if (!isAppleMobile(currentEnv())) return () => undefined;
  let timer: number | undefined;
  let start: { x: number; y: number } | null = null;
  let fired = false;

  const cancel = () => {
    window.clearTimeout(timer);
    start = null;
  };
  const onStart = (e: TouchEvent) => {
    cancel();
    fired = false;
    if (e.touches.length !== 1 || isTextTarget(e.target)) return;
    const { clientX: x, clientY: y } = e.touches[0];
    start = { x, y };
    const el = e.target;
    timer = window.setTimeout(() => {
      if (!(el instanceof Element)) return;
      fired = true;
      el.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }),
      );
    }, HOLD_MS);
  };
  const onMove = (e: TouchEvent) => {
    const t = e.touches[0];
    if (start && t && Math.hypot(t.clientX - start.x, t.clientY - start.y) > MOVE_TOLERANCE) cancel();
  };
  const onEnd = (e: Event) => {
    cancel();
    // The release after a long press would otherwise also click what was pressed, or close the menu again.
    if (fired && e.cancelable) e.preventDefault();
  };
  const opts = { passive: true } as const;
  target.addEventListener('touchstart', onStart, opts);
  target.addEventListener('touchmove', onMove, opts);
  target.addEventListener('touchend', onEnd);
  target.addEventListener('touchcancel', cancel, opts);
  return () => {
    cancel();
    target.removeEventListener('touchstart', onStart);
    target.removeEventListener('touchmove', onMove);
    target.removeEventListener('touchend', onEnd);
    target.removeEventListener('touchcancel', cancel);
  };
}
