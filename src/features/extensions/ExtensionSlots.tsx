import { listExtensions, useRegistryVersion } from '../../systems/registry';
import { openExtensionView } from './extensionUi';

/** The toolbar buttons of the registered extensions. */
export function ExtensionToolbarItems() {
  useRegistryVersion((s) => s.version);
  return (
    <>
      {listExtensions().flatMap((ext) =>
        (ext.toolbarItems ?? []).map((item) => (
          <button
            key={`${ext.id}.${item.id}`}
            type="button"
            className="icon-button"
            title={item.label}
            aria-label={item.label}
            onClick={() => {
              if (item.view) openExtensionView(ext.id, item.view);
              item.onClick?.();
            }}
          >
            {item.icon}
          </button>
        )),
      )}
    </>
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
  if (!slots.length) return null;
  return (
    <div className="extension-shell">
      {slots.map(({ key, Slot }) => (
        <Slot key={key} />
      ))}
    </div>
  );
}
