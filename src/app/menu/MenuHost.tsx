import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { closeMenu, useMenuStore } from './menuStore';

/** Renders the menu opened with openMenu() from menuStore.ts. See docs/ui/Window Layout.md#Menus */
export function MenuHost() {
  const open = useMenuStore((s) => s.open);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const { width, height } = ref.current.getBoundingClientRect();
    // A drop-up hangs above its point, right-aligned to it.
    const x = open.above ? open.x - width : open.x;
    const y = open.above ? open.y - height : open.y;
    setPos({
      x: Math.max(4, Math.min(x, window.innerWidth - width - 4)),
      y: Math.max(4, Math.min(y, window.innerHeight - height - 4)),
    });
    ref.current.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && closeMenu();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      }
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', closeMenu);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', closeMenu);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div ref={ref} className="menu" role="menu" aria-label={open.label} style={{ left: pos.x, top: pos.y }}>
      {open.items.map((item, i) =>
        item === 'separator' ? (
          <div key={i} className="menu__separator" role="separator" />
        ) : (
          <button
            key={i}
            type="button"
            role="menuitem"
            className={`menu__item${item.danger ? ' menu__item--danger' : ''}`}
            disabled={item.disabled}
            onClick={() => {
              closeMenu();
              item.onSelect();
            }}
          >
            {item.icon ? <Icon name={item.icon} size={16} /> : <span className="menu__icon-space" />}
            {item.label}
          </button>
        ),
      )}
    </div>
  );
}
