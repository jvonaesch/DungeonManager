import { createContext, useContext } from 'react';
import type { UseCode } from './useCode';

/**
 * What a spending code (`` `bonus action` ``, `` `resource: Rage` ``…) can do where it is drawn: `spend` spends it for
 * the character (an error message, or nothing when it worked) and `spent` tells whether it is used up right now (the
 * button looks different). Provided by a stat sheet and by the lists of an initiative participant or party member.
 * Without a provider the codes are drawn bold.
 */
export interface UseApi {
  spend: (use: UseCode) => string | undefined;
  spent: (use: UseCode) => boolean;
  /** How many of the resource or slot a use spends from are left, and how many there are (absent where unknown). */
  remaining?: (use: UseCode) => { left: number; max: number } | undefined;
  /** Why a use cannot be pressed here at all (its resource lives somewhere else); its button is disabled. */
  unavailable?: (use: UseCode) => string | undefined;
}
export const UseContext = createContext<UseApi | null>(null);
export const useSpender = () => useContext(UseContext);
