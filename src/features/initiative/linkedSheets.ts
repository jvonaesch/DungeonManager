import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Initiative, Participant } from '../../types/initiative';
import { effectRoundsAfter, passRounds, withoutExpired, type EffectRounds } from '../stat-sheet/effectRounds';
import { useSettings } from '../settings/settingsStore';
import { passEffectRounds } from './turnOrder';
import type { DeathSaves, HitPoints, StatSheet } from '../../types/statSheet';
import { initiativeBonus, savingThrowBonus } from '../stat-sheet/abilities';
import { serializeDataFile } from '../../types/dataFile';
import { useDocuments } from '../documents/documentStore';
import { documentPanels, useWorkspace, type DocumentParams } from '../workspace/workspaceStore';

/**
 * Linked stat sheets of an Initiative file. They are loaded as documents (so they autosave and follow
 * outside changes like any open file) and shared with open Stat Sheet tabs of the same file.
 * See docs/ui/Initiative View.md#Linked stat sheets
 */
export type LinkedSheet = { status: 'loading' } | { status: 'missing' } | { status: 'valid'; sheet: StatSheet };

export interface LiveValues {
  hp: HitPoints;
  statusEffects: string[];
  /** Rounds left of status effects with a duration. */
  effectRounds?: EffectRounds;
  concentration: string | null;
  deathSaves?: DeathSaves;
}

/** Loads the given stat sheets and returns their state by path. Unloads them again when no tab shows them. */
export function useLinkedSheets(paths: string[]): Record<string, LinkedSheet> {
  const key = [...new Set(paths)].sort().join('\n');
  const unique = useMemo(() => (key ? key.split('\n') : []), [key]);
  const parsed = useDocuments(useShallow((s) => unique.map((p) => s.docs[p])));

  // (Re)load sheets that are not loaded, e.g. after their own tab was closed and unloaded them.
  const missing = unique.filter((_, i) => !parsed[i]).join('\n');
  useEffect(() => {
    if (!missing) return;
    const { load } = useDocuments.getState();
    for (const path of missing.split('\n')) void load(path);
  }, [missing]);

  // When the view closes, unload the sheets it loaded unless a tab still shows them.
  const used = useRef(unique);
  useEffect(() => {
    used.current = unique;
  }, [unique]);
  useEffect(
    () => () => {
      const shown = new Set(
        documentPanels(useWorkspace.getState().api).map((p) => (p.params as unknown as DocumentParams).path),
      );
      for (const path of used.current) if (!shown.has(path)) void useDocuments.getState().unload(path);
    },
    [],
  );

  const result: Record<string, LinkedSheet> = {};
  unique.forEach((path, i) => {
    const doc = parsed[i];
    if (!doc) result[path] = { status: 'loading' };
    else if (doc.parsed.status === 'valid' && doc.parsed.type === 'statSheet')
      result[path] = { status: 'valid', sheet: doc.parsed.data as StatSheet };
    else result[path] = { status: 'missing' };
  });
  return result;
}

/** The sheet a participant is linked to, if it is loaded and valid. */
export function linkedSheetOf(p: Participant, sheets: Record<string, LinkedSheet>): StatSheet | undefined {
  const linked = p.statSheet ? sheets[p.statSheet] : undefined;
  return linked?.status === 'valid' ? linked.sheet : undefined;
}

/** Whether a participant's live values come from its stat sheet right now. */
export function isSynced(p: Participant, sheets: Record<string, LinkedSheet>): boolean {
  return !!p.sync && !!linkedSheetOf(p, sheets);
}

/** HP, status effects, concentration and death saves: from the linked sheet when synced, otherwise from the file. */
export function liveValues(p: Participant, sheets: Record<string, LinkedSheet>): LiveValues {
  const sheet = p.sync ? linkedSheetOf(p, sheets) : undefined;
  return sheet
    ? {
        hp: sheet.hitPoints,
        statusEffects: sheet.statusEffects,
        effectRounds: sheet.effectRounds,
        concentration: sheet.concentration,
        deathSaves: sheet.deathSaves,
      }
    : {
        hp: p.hp,
        statusEffects: p.statusEffects,
        effectRounds: p.effectRounds,
        concentration: p.concentration,
        deathSaves: p.deathSaves,
      };
}

/** Characters track death saves at 0 HP (creatures and ad-hoc participants just drop), and anyone who has some. */
export function hasDeathSaves(p: Participant, sheets: Record<string, LinkedSheet>): boolean {
  return linkedSheetOf(p, sheets)?.kind === 'character' || !!liveValues(p, sheets).deathSaves;
}

/** A stat sheet with live values applied. */
export function sheetWithLiveValues(sheet: StatSheet, values: Partial<LiveValues>): StatSheet {
  const next: StatSheet = { ...sheet };
  if (values.hp) next.hitPoints = values.hp;
  if (values.statusEffects) next.statusEffects = values.statusEffects;
  if (values.concentration !== undefined) next.concentration = values.concentration;
  if (values.deathSaves) next.deathSaves = values.deathSaves;
  const rounds = effectRoundsAfter(sheet.effectRounds, values);
  if (rounds) next.effectRounds = rounds;
  else delete next.effectRounds;
  return next;
}

/** Writes live values to a synced participant's stat sheet (autosaved like any edit). */
export function writeLiveValues(path: string, sheet: StatSheet, values: Partial<LiveValues>): void {
  useDocuments.getState().setText(path, serializeDataFile(sheetWithLiveValues(sheet, values)));
}

/**
 * Status effect durations after the round number changed from `from` to `next.round`: counted down (or back up) on
 * the participants and on the sheets of synced ones. Returns the encounter and the sheets to write, by path.
 */
export function passLinkedRounds(
  from: number,
  next: Initiative,
  sheets: Record<string, LinkedSheet>,
  removeExpired = useSettings.getState().removeExpiredEffects,
): { initiative: Initiative; sheets: Map<string, StatSheet> } {
  const changed = new Map<string, StatSheet>();
  const passed = next.round - from;
  if (passed !== 0)
    for (const p of next.participants) {
      const sheet = p.sync && p.statSheet ? linkedSheetOf(p, sheets) : undefined;
      if (sheet?.effectRounds && p.statSheet && !changed.has(p.statSheet))
        changed.set(p.statSheet, passedSheet(sheet, passed, removeExpired));
    }
  return { initiative: passEffectRounds(from, next, removeExpired), sheets: changed };
}

function passedSheet(sheet: StatSheet, passed: number, removeExpired: boolean): StatSheet {
  const effectRounds = passRounds(sheet.effectRounds, passed);
  if (!removeExpired || passed < 0) return { ...sheet, effectRounds };
  const kept = withoutExpired(sheet.statusEffects, effectRounds);
  const next = { ...sheet, statusEffects: kept.statusEffects };
  if (kept.effectRounds) next.effectRounds = kept.effectRounds;
  else delete next.effectRounds;
  return next;
}

/** Writes stat sheets (autosaved like any edit). */
export function writeSheets(sheets: Map<string, StatSheet>): void {
  for (const [path, sheet] of sheets) useDocuments.getState().setText(path, serializeDataFile(sheet));
}

/** Initiative bonus used for rolling: from the linked sheet, else the dexterity modifier. */
export function rollBonus(p: Participant, sheets: Record<string, LinkedSheet>): number {
  const sheet = linkedSheetOf(p, sheets);
  return sheet ? initiativeBonus(sheet) : (p.dexModifier ?? 0);
}

/** Constitution save bonus for concentration saves: from the linked sheet, else +0. */
export function concentrationBonus(p: Participant, sheets: Record<string, LinkedSheet>): number {
  const sheet = linkedSheetOf(p, sheets);
  return sheet ? savingThrowBonus(sheet, 'con') : 0;
}

/** Writes the quantity of the item at `index` of a stat sheet's equipment (autosaved like any edit): items consumed from the item list. */
export function writeItemQuantity(path: string, sheet: StatSheet, index: number, quantity: number): void {
  const equipment = (sheet.equipment ?? []).map((item, i) => (i === index ? { ...item, quantity } : item));
  useDocuments.getState().setText(path, serializeDataFile({ ...sheet, equipment }));
}
