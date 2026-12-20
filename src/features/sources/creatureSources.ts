import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { del, get, set } from 'idb-keyval';
import { listExtensions, useRegistryVersion } from '../../systems/registry';
import { extensionActive } from '../../systems/campaignConfig';
import { systemOf, useCampaignSystem } from '../../systems/campaignSystem';
import type { CreatureHit, CreatureSource, SourceOptions } from '../../systems/types';
import type { StatSheet } from '../../types/statSheet';
import { createSafeStore } from '../campaign/idbStore';
import { useEffect } from 'react';

/**
 * Creature sources of the extensions that are on in the open campaign (Draw Steel's Steel Compendium, as the SRD is
 * D&D's): their option values, and the files the user imported into them. See docs/concepts/Creature Sources.md
 */

/** The creature sources of the extensions that are active in the campaign with this configuration. */
export function activeSources(config: ReturnType<typeof useCampaignSystem.getState>['config']): CreatureSource[] {
  const systemExtension = systemOf(config).extension;
  return listExtensions()
    .filter((e) => e.creatureSources?.length && extensionActive(config, e.id, systemExtension))
    .flatMap((e) => e.creatureSources ?? []);
}

export function activeSourcesNow(): CreatureSource[] {
  return activeSources(useCampaignSystem.getState().config);
}

/** For components: the creature sources that apply to the open campaign. */
export function useCreatureSources(): CreatureSource[] {
  useRegistryVersion((s) => s.version);
  const config = useCampaignSystem((s) => s.config);
  return activeSources(config);
}

interface SourcePrefs {
  /** Option values the user changed, by source id. */
  options: Record<string, Record<string, string | boolean>>;
  /** The source shown first in the dialog. */
  last: string | null;
  /** How the user chose to get a source's data on first use: its standard download, or files imported by hand. */
  setup: Record<string, 'standard' | 'manual'>;
  setSetup: (source: string, setup: 'standard' | 'manual') => void;
  setOption: (source: string, option: string, value: string | boolean) => void;
  resetOptions: (source: string) => void;
  setLast: (source: string) => void;
}

export const useSourcePrefs = create<SourcePrefs>()(
  persist(
    (set) => ({
      options: {},
      last: null,
      setup: {},
      setSetup: (source, setup) => set((s) => ({ setup: { ...s.setup, [source]: setup } })),
      setOption: (source, option, value) =>
        set((s) => ({ options: { ...s.options, [source]: { ...s.options[source], [option]: value } } })),
      resetOptions: (source) =>
        set((s) => {
          const { [source]: _removed, ...rest } = s.options;
          void _removed;
          return { options: rest };
        }),
      setLast: (last) => set({ last }),
    }),
    { name: 'dm-creature-sources', version: 1 },
  ),
);

/** The option values of a source: the defaults, overridden by what the user set (and only for options it still has). */
export function resolveOptions(
  source: CreatureSource,
  saved: Record<string, string | boolean> | undefined,
): SourceOptions {
  const values: SourceOptions = {};
  for (const option of source.options ?? []) {
    const own = saved?.[option.id];
    values[option.id] = own !== undefined && typeof own === typeof option.default ? own : option.default;
  }
  return values;
}

export function useSourceOptions(source: CreatureSource): SourceOptions {
  const saved = useSourcePrefs((s) => s.options[source.id]);
  return resolveOptions(source, saved);
}

export function sourceOptionsNow(source: CreatureSource): SourceOptions {
  return resolveOptions(source, useSourcePrefs.getState().options[source.id]);
}

/** A creature from an imported file, kept on this device. */
export interface ImportedCreature {
  key: string;
  name: string;
  summary?: string;
  sheet: StatSheet;
}

const store = createSafeStore('dungeon-manager-sources', 'imports');

export async function listImports(source: string): Promise<ImportedCreature[]> {
  try {
    return (await get<ImportedCreature[]>(source, store)) ?? [];
  } catch {
    return [];
  }
}

/** Matches by name (all words, any order), like the SRD search; the empty query lists everything. */
export function filterByName<T extends { name: string }>(list: T[], query: string, limit = 50): T[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const found = list.filter((item) => {
    const name = item.name.toLocaleLowerCase();
    return words.every((w) => name.includes(w));
  });
  return found.slice(0, limit);
}

export interface ImportReport {
  added: number;
  /** Files that could not be read, with the reason. */
  failed: { name: string; error: string }[];
}

/**
 * Reads the files with the source's `parseFile` and stores the creatures (a creature with the same name replaces the
 * earlier one, so importing a newer download updates the list).
 */
export async function importFiles(
  source: CreatureSource,
  files: { name: string; text: string }[],
  options: SourceOptions,
): Promise<ImportReport> {
  const report: ImportReport = { added: 0, failed: [] };
  if (!source.parseFile)
    return { added: 0, failed: files.map((f) => ({ name: f.name, error: 'This source takes no files.' })) };
  const read: StatSheet[] = [];
  for (const file of files) {
    try {
      const sheets = source.parseFile(file.name, file.text, options);
      read.push(...sheets);
      report.added += sheets.length;
      if (sheets.length === 0) report.failed.push({ name: file.name, error: 'No creature found in it.' });
    } catch (e) {
      report.failed.push({ name: file.name, error: (e as Error).message });
    }
  }
  // Nothing was read: keep what is stored.
  if (report.added === 0) return report;
  const error = await storeCreatures(source.id, read);
  if (error) return { added: 0, failed: [{ name: 'the list', error }] };
  return report;
}

/** Adds creatures to what is stored for a source (one with the same name replaces the earlier one). */
async function storeCreatures(source: string, sheets: StatSheet[]): Promise<string | null> {
  const byKey = new Map((await listImports(source)).map((c) => [c.key, c]));
  for (const sheet of sheets) {
    const key = sheet.name.toLocaleLowerCase();
    byKey.set(key, { key, name: sheet.name, sheet });
  }
  const list = [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
  try {
    await set(source, list, store);
  } catch (e) {
    return `Could not be saved on this device: ${(e as Error).message}`;
  }
  changed(source);
  return null;
}

export async function clearImports(source: string): Promise<void> {
  try {
    await del(source, store);
    await del(`${source}:download`, store);
  } catch {
    // Nothing stored.
  }
  changed(source);
}

// ---- What is stored per source, and the standard download (shared by the search and the settings) ----

export interface SourceData {
  /** Creatures stored on this device; undefined while not read yet. */
  count?: number;
  /** When the standard data was last downloaded. */
  downloadedAt?: number;
  /** A download in progress: files done of total. */
  progress?: { done: number; total: number };
  error?: string;
  /** Rises with every change of the stored creatures, so lists read them again. */
  version: number;
}

export const useSourceData = create<{ sources: Record<string, SourceData> }>()(() => ({ sources: {} }));

function update(source: string, change: Partial<SourceData>): void {
  useSourceData.setState((s) => ({
    sources: { ...s.sources, [source]: { ...(s.sources[source] ?? { version: 0 }), ...change } },
  }));
}

function changed(source: string): void {
  update(source, { version: (useSourceData.getState().sources[source]?.version ?? 0) + 1 });
  void refreshSourceData(source);
}

/** Reads how many creatures are stored for a source and when its standard data was downloaded. */
export async function refreshSourceData(source: string): Promise<void> {
  const count = (await listImports(source)).length;
  let downloadedAt: number | undefined;
  try {
    downloadedAt = (await get<{ at: number }>(`${source}:download`, store))?.at;
  } catch {
    // Nothing stored.
  }
  update(source, { count, downloadedAt });
}

export function useSourceInfo(source: string): SourceData {
  const data = useSourceData((s) => s.sources[source]);
  useEffect(() => {
    if (data?.count === undefined) void refreshSourceData(source);
  }, [source, data?.count]);
  return data ?? { version: 0 };
}

const downloads = new Map<string, AbortController>();

/** Downloads a source's standard data and stores it; progress and errors go to `useSourceData`. */
export async function downloadSource(source: CreatureSource): Promise<void> {
  if (!source.download || downloads.has(source.id)) return;
  const controller = new AbortController();
  downloads.set(source.id, controller);
  update(source.id, { progress: { done: 0, total: 0 }, error: undefined });
  try {
    const sheets = await source.download.run(
      sourceOptionsNow(source),
      (done, total) => update(source.id, { progress: { done, total } }),
      controller.signal,
    );
    if (controller.signal.aborted) return;
    if (sheets.length === 0) throw new Error('Nothing was found to download.');
    const error = await storeCreatures(source.id, sheets);
    if (error) throw new Error(error);
    await set(`${source.id}:download`, { at: Date.now(), count: sheets.length }, store);
    useSourcePrefs.getState().setSetup(source.id, 'standard');
    changed(source.id);
  } catch (e) {
    if (!controller.signal.aborted) update(source.id, { error: (e as Error).message });
  } finally {
    downloads.delete(source.id);
    update(source.id, { progress: undefined });
  }
}

export function cancelDownload(source: string): void {
  downloads.get(source)?.abort();
}

export type { CreatureHit };
