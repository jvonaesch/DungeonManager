import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { closeMenu, isSubmenu, useMenuStore, type MenuEntry } from './menuStore';

const ENABLED = ':scope > button:not(:disabled)';

/** The open submenu: which entry of the main menu it belongs to, and where that entry sits. */
interface OpenSub {
  index: number;
  /** The main menu's left and right edge and the entry's top, for placing the submenu beside it. */
  anchor: { left: number; right: number; top: number };
  /** Move the focus into the submenu (keyboard or click), not on hover. */
  focus: boolean;
}

/** Renders the menu opened with openMenu() from menuStore.ts, with one level of submenus. See docs/ui/Window Layout.md#Menus */
export function MenuHost() {
  const open = useMenuStore((s) => s.open);
  const hostRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [sub, setSub] = useState<OpenSub | null>(null);
  const [subPos, setSubPos] = useState({ x: 0, y: 0 });
  // A newly opened menu starts with its submenus closed.
  const [shown, setShown] = useState(open);
  if (shown !== open) {
    setShown(open);
    setSub(null);
  }

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    if (!open || !mainRef.current) return;
    const { width, height } = mainRef.current.getBoundingClientRect();
    // A drop-up hangs above its point, right-aligned to it.
    const x = open.above ? open.x - width : open.x;
    const y = open.above ? open.y - height : open.y;
    setPos({
      x: Math.max(4, Math.min(x, window.innerWidth - width - 4)),
      y: Math.max(4, Math.min(y, window.innerHeight - height - 4)),
    });
    mainRef.current.querySelector<HTMLButtonElement>(ENABLED)?.focus();
  }, [open]);

  // The submenu opens to the right of the main menu, or to its left when there is no room.
  useLayoutEffect(() => {
    if (!sub || !subRef.current) return;
    const { width, height } = subRef.current.getBoundingClientRect();
    const { left, right, top } = sub.anchor;
    setSubPos({
      x: right + width <= window.innerWidth - 4 ? right : Math.max(4, left - width),
      y: Math.max(4, Math.min(top - 5, window.innerHeight - height - 4)),
    });
    if (sub.focus) subRef.current.querySelector<HTMLButtonElement>(ENABLED)?.focus();
  }, [sub]);

  const openSub = (index: number, trigger: HTMLElement, focus: boolean) => {
    const menu = mainRef.current!.getBoundingClientRect();
    setSub({ index, focus, anchor: { left: menu.left, right: menu.right, top: trigger.getBoundingClientRect().top } });
  };

  const closeSub = () => {
    if (!sub) return;
    mainRef.current?.querySelector<HTMLButtonElement>(`[data-submenu="${sub.index}"]`)?.focus();
    setSub(null);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !hostRef.current?.contains(e.target as Node) && closeMenu();
    const onKey = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const inSub = !!subRef.current && !!active && subRef.current.contains(active);
      if (e.key === 'Escape') {
        if (inSub) closeSub();
        else closeMenu();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const menu = inSub ? subRef.current : mainRef.current;
        const buttons = [...(menu?.querySelectorAll<HTMLButtonElement>(ENABLED) ?? [])];
        const i = buttons.indexOf(active as HTMLButtonElement);
        buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      } else if (e.key === 'ArrowRight' && active?.dataset.submenu) {
        e.preventDefault();
        openSub(Number(active.dataset.submenu), active, true);
      } else if (e.key === 'ArrowLeft' && inSub) {
        e.preventDefault();
        closeSub();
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
    // openSub and closeSub only read refs and `sub`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sub]);

  if (!open) return null;

  const renderItems = (items: MenuEntry[], main: boolean) =>
    items.map((item, i) => {
      if (item === 'separator') return <div key={i} className="menu__separator" role="separator" />;
      const icon = item.icon ? <Icon name={item.icon} size={16} /> : <span className="menu__icon-space" />;
      if (isSubmenu(item)) {
        const expanded = main && sub?.index === i;
        return (
          <button
            key={i}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={expanded}
            data-submenu={i}
            className={`menu__item${expanded ? ' menu__item--expanded' : ''}${item.danger ? ' menu__item--danger' : ''}`}
            disabled={item.disabled}
            onPointerEnter={(e) => main && openSub(i, e.currentTarget, false)}
            onClick={(e) => main && openSub(i, e.currentTarget, true)}
          >
            {icon}
            {item.label}
            <Icon name="chevron-right" size={14} className="icon menu__chevron" />
          </button>
        );
      }
      return (
        <button
          key={i}
          type="button"
          role="menuitem"
          className={`menu__item${item.danger ? ' menu__item--danger' : ''}`}
          disabled={item.disabled}
          onPointerEnter={() => main && setSub(null)}
          onClick={() => {
            closeMenu();
            item.onSelect();
          }}
        >
          {icon}
          {item.label}
        </button>
      );
    });

  const subItem = sub ? open.items[sub.index] : undefined;
  return (
    <div ref={hostRef} className="menu-host">
      <div ref={mainRef} className="menu" role="menu" aria-label={open.label} style={{ left: pos.x, top: pos.y }}>
        {renderItems(open.items, true)}
      </div>
      {subItem && isSubmenu(subItem) && (
        <div
          ref={subRef}
          className="menu menu--sub"
          role="menu"
          aria-label={subItem.label}
          style={{ left: subPos.x, top: subPos.y }}
        >
          {renderItems(subItem.submenu, false)}
        </div>
      )}
    </div>
  );
}
