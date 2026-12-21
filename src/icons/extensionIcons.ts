import type { ReactNode } from 'react';
import type { IconName } from './icons';

/**
 * Icons that extensions bring (`Extension.icons`), next to the built-in set: drawn the same way (24×24 grid, strokes in
 * `currentColor`), registered under `<extension id>.<name>` while the extension is, so `Icon`, menus, palette commands
 * and toolbar buttons take them by name. Built-in names have no dot, so the two never clash. See docs/ui/Icons.md#Extension icons
 */
export type ExtensionIconName = `${string}.${string}`;

/** A built-in icon or one of an extension. */
export type AnyIconName = IconName | ExtensionIconName;

const registered = new Map<string, ReactNode>();

/** Registers an extension's icons (replacing those it had); names that are not plain words are skipped. */
export function registerExtensionIcons(extensionId: string, icons: Record<string, ReactNode> | undefined): void {
  unregisterExtensionIcons(extensionId);
  for (const [name, drawing] of Object.entries(icons ?? {}))
    if (/^[a-z0-9-]+$/i.test(name)) registered.set(`${extensionId}.${name}`, drawing);
}

export function unregisterExtensionIcons(extensionId: string): void {
  for (const name of [...registered.keys()]) if (name.startsWith(`${extensionId}.`)) registered.delete(name);
}

/** The drawing of an extension icon; undefined when no registered extension has it. */
export function extensionIcon(name: string): ReactNode | undefined {
  return registered.get(name);
}
