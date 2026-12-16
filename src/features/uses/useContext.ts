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
}
export const UseContext = createContext<UseApi | null>(null);
export const useSpender = () => useContext(UseContext);
