import type { Extension, GameSystem, SheetSection } from './types';

/**
 * The registered extensions, their game systems and sheet sections. Filled at start-up by `src/extensions/index.ts`.
 * See docs/concepts/Game Systems.md#Registry
 */
const extensions = new Map<string, Extension>();
const systems = new Map<string, GameSystem>();
const sections = new Map<string, SheetSection>();

/** Adds an extension; registering an id again replaces it (hot reload, tests). */
export function registerExtension(extension: Extension): void {
  extensions.set(extension.id, extension);
  for (const system of extension.systems ?? []) systems.set(system.id, { ...system, extension: extension.id });
  for (const [id, section] of Object.entries(extension.sections ?? {})) sections.set(id, section);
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
