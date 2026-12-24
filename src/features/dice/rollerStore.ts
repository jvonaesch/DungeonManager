import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  hasNatural1,
  hasNatural20,
  dice as simpleDice,
  roll,
  sumKept,
  type DiceGroup,
  type DiceResult,
  type DiceRoll,
} from './dice';
import { formatNotation, MAX_DICE, MAX_GROUPS, MAX_MODIFIER, parseNotation } from './notation';
import { resolvePreferences } from '../settings/preferences';
import { useSettings } from '../settings/settingsStore';

/**
 * State of the dice roller popup, including the short "shuffle" before the
 * result is revealed and the roll history. See docs/ui/Dice Roller.md#Shuffle
 */

/** How long the numbers shuffle before they stop on the result. */
export const SHUFFLE_MS = 500;
/** How often the shuffling numbers change. */
export const SHUFFLE_TICK_MS = 50;
/** How many rolls the history keeps. */
export const HISTORY_SIZE = 20;

export { MAX_DICE, MAX_GROUPS, MAX_MODIFIER };

const defaultDice: DiceRoll = simpleDice(1, 20);

export interface HistoryEntry {
  /** The `rollId` of the roll. */
  id: number;
  notation: string;
  label?: string;
  total: number;
  /** Kept dice values, e.g. "4, 6". */
  detail: string;
  time: number;
  /** A kept d20 showed a 20. */
  natural20?: boolean;
  natural1?: boolean;
}

interface RollerState {
  open: boolean;
  /** What to roll. */
  dice: DiceRoll;
  /** The dice group the die type and count controls change. */
  active: number;
  /** Optional caption, e.g. "Goblin · Stealth". */
  label?: string;
  /** Name of a common roll that replaced the caption; shown as the popup's title instead of the notation. */
  title?: string;
  /** Name of a common roll that kept the caption of the roll before, added to it (e.g. "Aria · Stealth · Bless"). */
  extra?: string;
  /** The final result. It is decided as soon as a roll starts; the shuffle is only for show. */
  result: DiceResult | null;
  /** Random faces shown while shuffling, one array per group. */
  faces: number[][];
  shuffling: boolean;
  /** Increases with every roll so components can restart their animations. */
  rollId: number;
  /** Most recent first. Only filled while the history setting is on. */
  history: HistoryEntry[];
  /** Where the total goes when a caller asked for it (e.g. "Entered as initiative"), shown in the popup. */
  resultTarget?: string;
  /** The reduced popup (only the roll, the result and *Roll again*), used for random table rolls. */
  simple: boolean;

  /**
   * Opens the popup and rolls immediately. With `onResult`, the revealed total (and that of every reroll or
   * modifier change until the next roll is opened) is passed back, e.g. to enter it as initiative.
   */
  openRoller: (dice?: DiceRoll, label?: string, onResult?: ResultCallback, options?: { simple?: boolean }) => void;
  close: () => void;
  /** Rolls the current dice again. */
  reroll: () => void;
  /** Ends the shuffle and reveals the result. */
  stop: () => void;
  /** Changes one dice group and rolls again. */
  setGroup: (index: number, patch: Partial<DiceGroup>) => void;
  /** Adds a dice group (default 1d20) and rolls; the dice popup passes the die its game system adds. */
  addGroup: (group?: DiceGroup) => void;
  removeGroup: (index: number) => void;
  selectGroup: (index: number) => void;
  /** Changes the modifier; only the total is updated. */
  setModifier: (modifier: number) => void;
  /** Rolls typed notation; `x` is the modifier of the current roll. Returns an error message if it cannot be read. */
  rollNotation: (text: string) => string | null;
  /**
   * Rolls an entry of the common rolls panel. Its name becomes the title, or with `keepName` is added to the caption
   * of the roll before, which stays, and so does where its result goes ("Entered as initiative"). Returns an error if the notation is unreadable.
   */
  rollCommon: (notation: string, label: string, keepName?: boolean) => string | null;
  clearHistory: () => void;
}

export interface ResultCallback {
  (total: number): void;
  /** Short note shown in the popup, e.g. "Entered as initiative". */
  target?: string;
}

let resultCallback: ResultCallback | undefined;
let tick: ReturnType<typeof setInterval> | undefined;
let end: ReturnType<typeof setTimeout> | undefined;

function clearTimers() {
  clearInterval(tick);
  clearTimeout(end);
  tick = end = undefined;
}

function randomFaces({ groups }: DiceRoll): number[][] {
  return groups.map((g) => Array.from({ length: g.count }, () => Math.floor(Math.random() * g.sides) + 1));
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** The animation runs only when it is enabled in Settings and motion is not reduced. */
export function shuffleEnabled(): boolean {
  const settings = useSettings.getState();
  if (!settings.diceAnimation) return false;
  const { motion } = resolvePreferences(settings, {
    prefersLight: false,
    prefersReducedMotion: prefersReducedMotion(),
    prefersMoreContrast: false,
  });
  return motion === 'full';
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function normaliseGroup(group: DiceGroup): DiceGroup {
  const count = clamp(group.count, 1, MAX_DICE);
  const next: DiceGroup = { count, sides: group.sides };
  if (group.keep && count > 1) next.keep = { mode: group.keep.mode, count: clamp(group.keep.count, 1, count - 1) };
  return next;
}

function historyEntry(id: number, result: DiceResult, label?: string): HistoryEntry {
  const kept = result.groups.flatMap((g) => g.rolls.filter((_, i) => g.kept[i]));
  return {
    id,
    notation: formatNotation(result.dice),
    label,
    total: result.total,
    detail: kept.join(', '),
    time: Date.now(),
    ...(hasNatural20(result) ? { natural20: true } : {}),
    ...(hasNatural1(result) ? { natural1: true } : {}),
  };
}

/**
 * Caption parts without empty ones and without repeats (ignoring case): "Advantage · Advantage" shows once.
 * Parts that are themselves joined with " · " are split first, so "Aria · Stealth" and "Stealth" overlap too.
 */
export function captionParts(parts: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of parts.flatMap((p) => (p ? p.split(' · ') : []))) {
    const text = part.trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    result.push(text);
  }
  return result;
}

export const HISTORY_STORAGE_KEY = 'dm-roll-history';

export const useRoller = create<RollerState>()(
  persist(
    (set, get) => {
      /** Reports the revealed roll to the caller and adds it to the history. */
      function record() {
        const { result, rollId, label, title, extra, history } = get();
        if (result) resultCallback?.(result.total);
        if (!result || !useSettings.getState().rollHistory || history[0]?.id === rollId) return;
        const caption = captionParts([title, label, extra]).join(' · ') || undefined;
        set({ history: [historyEntry(rollId, result, caption), ...history].slice(0, HISTORY_SIZE) });
      }

      function start(dice: DiceRoll) {
        clearTimers();
        const result = roll(dice);
        const animate = shuffleEnabled();
        set((s) => ({
          dice,
          active: clamp(s.active, 0, dice.groups.length - 1),
          result,
          faces: randomFaces(dice),
          shuffling: animate,
          rollId: s.rollId + 1,
        }));
        if (!animate) return record();
        tick = setInterval(() => set({ faces: randomFaces(dice) }), SHUFFLE_TICK_MS);
        // With "keep rolling" on, only Enter or the Stop button ends the shuffle.
        if (!useSettings.getState().keepRolling) end = setTimeout(() => get().stop(), SHUFFLE_MS);
      }

      return {
        open: false,
        dice: defaultDice,
        active: 0,
        result: null,
        faces: [],
        shuffling: false,
        rollId: 0,
        history: [],
        simple: false,

        openRoller: (dice, label, onResult, options) => {
          resultCallback = onResult;
          set({
            open: true,
            simple: !!options?.simple && !useSettings.getState().fullDicePopup,
            label,
            title: undefined,
            extra: undefined,
            resultTarget: onResult?.target,
            ...(dice ? { active: dice.groups.length - 1 } : {}),
          });
          start(dice ?? get().dice);
        },
        close: () => {
          const wasShuffling = get().shuffling;
          clearTimers();
          set({ open: false, shuffling: false });
          if (wasShuffling) record();
        },
        reroll: () => start(get().dice),
        stop: () => {
          clearTimers();
          if (!get().shuffling) return;
          set({ shuffling: false });
          record();
        },
        setGroup: (index, patch) => {
          const { dice } = get();
          if (!dice.groups[index]) return;
          const groups = dice.groups.map((g, i) => (i === index ? normaliseGroup({ ...g, ...patch }) : g));
          set({ active: index });
          start({ ...dice, groups });
        },
        addGroup: (group = { count: 1, sides: 20 }) => {
          const { dice } = get();
          if (dice.groups.length >= MAX_GROUPS) return;
          set({ active: dice.groups.length });
          start({ ...dice, groups: [...dice.groups, normaliseGroup(group)] });
        },
        removeGroup: (index) => {
          const { dice, active } = get();
          if (dice.groups.length <= 1) return;
          set({ active: active >= index ? Math.max(0, active - 1) : active });
          start({ ...dice, groups: dice.groups.filter((_, i) => i !== index) });
        },
        selectGroup: (index) => set({ active: clamp(index, 0, get().dice.groups.length - 1) }),
        setModifier: (value) => {
          const { dice, result, history, rollId } = get();
          const modifier = clamp(value, -MAX_MODIFIER, MAX_MODIFIER);
          const nextDice = { ...dice, modifier };
          const nextResult = result && { ...result, dice: nextDice, total: sumKept(result.groups, modifier) };
          set({
            dice: nextDice,
            result: nextResult,
            // Keep the history in step when the modifier of the latest roll changes.
            history:
              nextResult && history[0]?.id === rollId
                ? [{ ...history[0], notation: formatNotation(nextDice), total: nextResult.total }, ...history.slice(1)]
                : history,
          });
          if (nextResult && !get().shuffling) resultCallback?.(nextResult.total);
        },
        rollNotation: (text) => {
          const parsed = parseNotation(text, { previousModifier: get().dice.modifier });
          if (!parsed.ok) return parsed.error;
          resultCallback = undefined;
          set({
            label: undefined,
            title: undefined,
            extra: undefined,
            resultTarget: undefined,
            active: parsed.dice.groups.length - 1,
          });
          start(parsed.dice);
          return null;
        },
        rollCommon: (notation, name, keepName = false) => {
          const parsed = parseNotation(notation, { previousModifier: get().dice.modifier });
          if (!parsed.ok) return parsed.error;
          // A common roll that keeps the name of the roll (advantage on an initiative roll) is still that roll: its
          // result keeps going where the roll sent it ("Entered as initiative").
          if (!keepName) resultCallback = undefined;
          set({
            ...(keepName ? { extra: name } : { label: undefined, title: name, extra: undefined }),
            ...(keepName ? {} : { resultTarget: undefined }),
            active: parsed.dice.groups.length - 1,
          });
          start(parsed.dice);
          return null;
        },
        clearHistory: () => set({ history: [] }),
      };
    },
    {
      // Only the history survives a reload; the roll counter comes along so new entries get new ids.
      name: HISTORY_STORAGE_KEY,
      version: 1,
      partialize: (s) => ({ history: s.history, rollId: s.rollId }),
    },
  ),
);
