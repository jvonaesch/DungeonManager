import { Icon } from '../../icons/Icon';
import type { AnyIconName } from '../../icons/extensionIcons';
import { useEffect, useRef } from 'react';
import { listExtensions, useRegistryVersion } from '../../systems/registry';
import { openExtensionView } from './extensionUi';

/** The toolbar buttons of the registered extensions. `onPick` runs after one was pressed. */
export function ExtensionToolbarItems({ onPick }: { onPick?: () => void } = {}) {
  useRegistryVersion((s) => s.version);
  return (
    <>
      {listExtensions().flatMap((ext) =>
        (ext.toolbarItems ?? []).map((item) => (
          <button
            key={`${ext.id}.${item.id}`}
            type="button"
            className="icon-button"
            title={`${item.label}${item.view ? ' (Ctrl+Shift: another tab)' : ''}`}
            aria-label={item.label}
            onClick={(e) => {
              // Ctrl+Shift opens one more tab of the view (to drag between two of them).
              if (item.view) openExtensionView(ext.id, item.view, { newWindow: e.ctrlKey && e.shiftKey });
              item.onClick?.();
              onPick?.();
            }}
          >
            {typeof item.icon === 'string' ? <Icon name={item.icon as AnyIconName} /> : item.icon}
          </button>
        )),
      )}
    </>
  );
}

/**
 * Phone layout: the extension toolbar buttons as a row above the files in the files popup (the phone has no toolbar).
 * Renders nothing without extension buttons. Pressing one closes the popup. See docs/ui/Phone Layout.md#Files popup
 */
export function PhoneToolbarWidget({ onPick }: { onPick: () => void }) {
  useRegistryVersion((s) => s.version);
  if (!listExtensions().some((ext) => (ext.toolbarItems ?? []).length > 0)) return null;
  return (
    <div className="phone-toolbar-widget" role="toolbar" aria-label="Extensions">
      <ExtensionToolbarItems onPick={onPick} />
    </div>
  );
}

/** The bottom strip across the whole window: the `shell` components of the registered extensions. */
export function ExtensionShell() {
  useRegistryVersion((s) => s.version);
  const slots = listExtensions().flatMap((ext) =>
    (ext.shell ?? [])
      .filter((s) => s.placement === 'bottom')
      .map((s) => ({ key: `${ext.id}.${s.id}`, Slot: s.component })),
  );
  const ref = useRef<HTMLDivElement>(null);
  const shown = slots.length > 0;
  // The phone layout's floating buttons sit above the strip: they read its height from this variable.
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!shown || !el || typeof ResizeObserver === 'undefined') return;
    const update = () => root.style.setProperty('--extension-shell-height', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--extension-shell-height');
    };
  }, [shown]);
  if (!shown) return null;
  return (
    <div className="extension-shell" ref={ref}>
      {slots.map(({ key, Slot }) => (
        <Slot key={key} />
      ))}
    </div>
  );
}
