import { create } from 'zustand';
import { roll, type DiceResult, type DiceRoll } from './dice';
import { resolvePreferences } from '../settings/preferences';
import { useSettings } from '../settings/settingsStore';

/**
 * State of the dice roller popup, including the short "shuffle" before the
 * result is revealed. See docs/ui/Dice Roller.md#Shuffle
 */

/** How long the numbers shuffle before they stop on the result. */
export const SHUFFLE_MS = 500;
/** How often the shuffling numbers change. */
export const SHUFFLE_TICK_MS = 50;

export const MAX_DICE = 20;
export const MAX_MODIFIER = 99;

const defaultDice: DiceRoll = { count: 1, sides: 20, modifier: 0 };

interface RollerState {
  open: boolean;
  /** What to roll. */
  dice: DiceRoll;
  /** Optional caption, e.g. "Goblin · Stealth". */
  label?: string;
  /** The final result. It is decided as soon as a roll starts; the shuffle is only for show. */
  result: DiceResult | null;
  /** Random faces shown while shuffling. */
  faces: number[];
  shuffling: boolean;
  /** Increases with every roll so components can restart their animations. */
  rollId: number;

  /** Opens the popup and rolls immediately. */
  openRoller: (dice?: DiceRoll, label?: string) => void;
  close: () => void;
  /** Rolls the current dice again. */
  reroll: () => void;
  /** Ends the shuffle early and reveals the result. */
  stop: () => void;
  /** Changes the dice. A new die type or count rolls again; a new modifier only updates the total. */
  setDice: (patch: Partial<DiceRoll>) => void;
}

let tick: ReturnType<typeof setInterval> | undefined;
let end: ReturnType<typeof setTimeout> | undefined;

function clearTimers() {
  clearInterval(tick);
  clearTimeout(end);
  tick = end = undefined;
}

function randomFaces({ count, sides }: DiceRoll): number[] {
  return Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
}

/** The animation runs only when it is enabled in Settings and motion is not reduced. */
export function shuffleEnabled(): boolean {
  const settings = useSettings.getState();
  if (!settings.diceAnimation) return false;
  const prefersReducedMotion =
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const { motion } = resolvePreferences(settings, {
    prefersLight: false,
    prefersReducedMotion,
    prefersMoreContrast: false,
  });
  return motion === 'full';
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const useRoller = create<RollerState>()((set, get) => {
  function start(dice: DiceRoll) {
    clearTimers();
    const result = roll(dice);
    const animate = shuffleEnabled();
    set((s) => ({ dice, result, faces: randomFaces(dice), shuffling: animate, rollId: s.rollId + 1 }));
    if (!animate) return;
    tick = setInterval(() => set({ faces: randomFaces(dice) }), SHUFFLE_TICK_MS);
    end = setTimeout(() => get().stop(), SHUFFLE_MS);
  }

  return {
    open: false,
    dice: defaultDice,
    result: null,
    faces: [],
    shuffling: false,
    rollId: 0,

    openRoller: (dice, label) => {
      set({ open: true, label });
      start(dice ?? get().dice);
    },
    close: () => {
      clearTimers();
      set({ open: false, shuffling: false });
    },
    reroll: () => start(get().dice),
    stop: () => {
      clearTimers();
      set({ shuffling: false });
    },
    setDice: (patch) => {
      const current = get().dice;
      const dice: DiceRoll = {
        count: clamp(patch.count ?? current.count, 1, MAX_DICE),
        sides: patch.sides ?? current.sides,
        modifier: clamp(patch.modifier ?? current.modifier, -MAX_MODIFIER, MAX_MODIFIER),
      };
      if (dice.count !== current.count || dice.sides !== current.sides) {
        start(dice);
        return;
      }
      const result = get().result;
      set({
        dice,
        result: result && {
          ...result,
          modifier: dice.modifier,
          total: result.total - result.modifier + dice.modifier,
        },
      });
    },
  };
});
