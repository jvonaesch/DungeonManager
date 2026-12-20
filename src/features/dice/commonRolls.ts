import { z } from 'zod';
import { create } from 'zustand';
import { useCampaign } from '../campaign/campaignStore';
import type { CampaignFs } from '../campaign/fs/types';
import { parseNotation } from './notation';
import { gameSystemNow, useCampaignSystem } from '../../systems/campaignSystem';
import { useRoller } from './rollerStore';

/**
 * The "Common rolls" side panel of the dice roller: one-click rolls such as Advantage,
 * customisable per campaign. See docs/ui/Dice Roller.md#Common rolls
 */
export interface CommonRoll {
  label: string;
  /** Dice notation, see notation.ts (e.g. `2d20kh1 + x`, `8d6`). */
  notation: string;
  /**
   * Keep the caption of the roll before and add this name to it (e.g. "Aria · Stealth · Advantage"), instead of
   * showing this name as the title.
   */
  keepName?: boolean;
}

export const COMMON_ROLLS_FILE = '.dungeon-manager/common-rolls.json';
const COMMON_ROLLS_VERSION = 1;
export const MAX_COMMON_ROLLS = 12;
export const MAX_LABEL_LENGTH = 40;

/** The D&D 5e defaults. */
export const DEFAULT_COMMON_ROLLS: readonly CommonRoll[] = [
  { label: 'Advantage', notation: '2d20kh1 + x', keepName: true },
  { label: 'Disadvantage', notation: '2d20kl1 + x', keepName: true },
];

/**
 * The defaults of the open campaign's game system: Advantage and Disadvantage in D&D 5e, Edge and Bane in Draw Steel.
 * See docs/concepts/Game Systems.md#Rolls
 */
export function defaultCommonRolls(): readonly CommonRoll[] {
  return gameSystemNow().commonRolls;
}

const fileSchema = z.object({
  version: z.literal(COMMON_ROLLS_VERSION),
  rolls: z.array(z.object({ label: z.string(), notation: z.string(), keepName: z.boolean().optional() })),
});

/** Checks one entry. Returns an error message, or null when it is fine. */
export function validateCommonRoll(roll: CommonRoll): string | null {
  if (!roll.label.trim()) return 'Give the roll a name.';
  if (roll.label.trim().length > MAX_LABEL_LENGTH) return `Names can be at most ${MAX_LABEL_LENGTH} characters.`;
  const parsed = parseNotation(roll.notation);
  return parsed.ok ? null : parsed.error;
}

/** Reads the campaign file. Entries that cannot be rolled are skipped; null if the file is not usable at all. */
export function parseCommonRolls(text: string): CommonRoll[] | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const result = fileSchema.safeParse(json);
  if (!result.success) return null;
  return result.data.rolls
    .map((r) => toCommonRoll(r))
    .filter((r) => validateCommonRoll(r) === null)
    .slice(0, MAX_COMMON_ROLLS);
}

/** A trimmed entry; `keepName` only when set. */
export function toCommonRoll({ label, notation, keepName }: CommonRoll): CommonRoll {
  return { label: label.trim(), notation: notation.trim(), ...(keepName ? { keepName: true } : {}) };
}

export function serializeCommonRolls(rolls: readonly CommonRoll[]): string {
  const data = { version: COMMON_ROLLS_VERSION, rolls: rolls.map(toCommonRoll) };
  return JSON.stringify(data, null, 2) + '\n';
}

/** Used without an open campaign, and for campaigns whose folder cannot be written (read-only snapshots). */
function storageKey(fs: CampaignFs | null): string {
  return fs ? `dm-common-rolls:${fs.name}` : 'dm-common-rolls';
}

interface CommonRollsState {
  rolls: readonly CommonRoll[];
  /** Whether the list differs from the defaults (shown as "customised" in the panel). */
  custom: boolean;
  /** Error while saving, shown in the panel. */
  error: string | null;
  /** Reads the list of the open campaign (or of this browser when none is open); the defaults if there is none. */
  load: () => Promise<void>;
  /** Saves a new list for the open campaign (or this browser). Returns false if it could not be saved. */
  save: (rolls: readonly CommonRoll[]) => Promise<boolean>;
}

export const useCommonRolls = create<CommonRollsState>()((set) => ({
  rolls: DEFAULT_COMMON_ROLLS,
  custom: false,
  error: null,

  load: async () => {
    const fs = useCampaign.getState().fs;
    let text: string | null = fs
      ? await fs.readText(COMMON_ROLLS_FILE).then(
          (r) => r.text,
          () => null,
        )
      : null;
    if (text === null && !fs?.writable) text = localStorage.getItem(storageKey(fs));
    // Ignore the answer if another campaign was opened in the meantime.
    if (useCampaign.getState().fs !== fs) return;
    const rolls = text === null ? null : parseCommonRolls(text);
    set({ rolls: rolls ?? defaultCommonRolls(), custom: rolls !== null, error: null });
  },

  save: async (rolls) => {
    const fs = useCampaign.getState().fs;
    const next = rolls.slice(0, MAX_COMMON_ROLLS);
    set({ rolls: next, custom: true, error: null });
    try {
      if (fs?.writable) await fs.writeText(COMMON_ROLLS_FILE, serializeCommonRolls(next));
      else localStorage.setItem(storageKey(fs), serializeCommonRolls(next));
      return true;
    } catch (e) {
      set({ error: `Could not save the common rolls: ${(e as Error).message}` });
      return false;
    }
  },
}));

// Each campaign has its own list: reload it whenever another campaign is opened or closed.
useCampaign.subscribe((state, previous) => {
  if (state.fs !== previous.fs) void useCommonRolls.getState().load();
});

// The campaign's game system decides the defaults and the dice the popup starts with (2d10 in Draw Steel).
useCampaignSystem.subscribe((state, previous) => {
  if (state.config.system === previous.config.system) return;
  void useCommonRolls.getState().load();
  if (!useRoller.getState().open) useRoller.setState({ dice: gameSystemNow().defaultDice, active: 0 });
});

void useCommonRolls.getState().load();
