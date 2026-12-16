import { createContext, useContext } from 'react';
import type { UseCode } from './useCode';

/**
 * Provided by a stat sheet: pressing a spending code (`` `bonus action` ``, `` `resource: Rage` ``…) in the sheet's
 * texts spends it for this character. Without a provider the codes are drawn bold. Returns an error message, or
 * nothing when it worked.
 */
export const UseContext = createContext<((use: UseCode) => string | undefined) | null>(null);
export const useSpender = () => useContext(UseContext);
