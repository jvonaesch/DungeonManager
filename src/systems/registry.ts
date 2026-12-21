import { create } from 'zustand';
import { registerCommand, unregisterCommandsOf } from '../features/commands/registry';
import { registerExtensionIcons, unregisterExtensionIcons } from '../icons/extensionIcons';
import type { Extension, ExtensionExample, GameSystem, SheetSection } from './types';

/**
 * The registered extensions, their game systems and sheet sections. Filled at start-up by `src/extensions/index.ts`
 * (built-in) and by the loader of imported extensions (`src/extensions/external/`), which can also take them out again.
 * See docs/concepts/Game Systems.md#Registry
 */
const extensions = new Map<string, Extension>();

/** Counts changes, so components that list extensions or systems render again after an import or removal. */
export const useRegistryVersion = create<{ version: number }>()(() => ({ version: 0 }));

/** Systems and sections by id, rebuilt on every change so their identity stays stable between renders. */
let systems = new Map<string, GameSystem>();
let sections = new Map<string, SheetSection>();

function rebuild(): void {
  systems = new Map();
  sections = new Map();
  for (const extension of extensions.values()) {
    for (const system of extension.systems ?? []) systems.set(system.id, { ...system, extension: extension.id });
    for (const [id, section] of Object.entries(extension.sections ?? {})) sections.set(id, section);
  }
  useRegistryVersion.setState((s) => ({ version: s.version + 1 }));
}

/** Adds an extension; registering an id again replaces it (hot reload, tests, updating an imported extension). */
export function registerExtension(extension: Extension): void {
  extensions.set(extension.id, extension);
  registerExtensionIcons(extension.id, extension.icons);
  // Commands are tied to the extension: an update replaces them, ids outside `<id>.` are ignored.
  unregisterCommandsOf(extension.id);
  for (const command of extension.commands ?? []) {
    if (command.id.startsWith(`${extension.id}.`)) registerCommand(command);
  }
  rebuild();
}

/** Takes an extension out (an imported one that is removed or switched off); false when it was not registered. */
export function unregisterExtension(id: string): boolean {
  const extension = extensions.get(id);
  if (!extension || extension.core) return false;
  extensions.delete(id);
  unregisterCommandsOf(id);
  unregisterExtensionIcons(id);
  rebuild();
  return true;
}

export function getExtension(id: string): Extension | undefined {
  return extensions.get(id);
}

export function listExtensions(): Extension[] {
  return [...extensions.values()];
}

export function getSystem(id: string): GameSystem | undefined {
  return systems.get(id);
}

export function listSystems(): GameSystem[] {
  return [...systems.values()];
}

export function sheetSection(id: string): SheetSection | undefined {
  return sections.get(id);
}

/** The example campaigns of the registered extensions (the D&D 5e one is built into the app, see `example.ts`). */
export function listExtensionExamples(): { example: ExtensionExample; extension: Extension }[] {
  return listExtensions().flatMap((extension) => (extension.examples ?? []).map((example) => ({ example, extension })));
}
