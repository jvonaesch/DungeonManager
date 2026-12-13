import type { DataFileType } from '../../types/dataFile';
import { readBuildInfo } from '../../app/preview/buildInfo';
import { useSettings } from './settingsStore';

/**
 * Experimental features can be switched off together (Settings > App). The default depends on the build: they are off
 * on the stable site and in the apps, and on in the always-latest preview build (`VITE_BUILD_BRANCH` is set, see
 * app/preview/buildInfo.ts). A choice made in the settings wins over that default.
 * See docs/ui/Settings.md#Experimental features
 */

/** Document types that are still experimental: hidden from the new-file menus and not opened while experiments are off. */
export const EXPERIMENTAL_TYPES: readonly DataFileType[] = ['spellList', 'cardIndex'];

/** Whether this is the "latest" preview build. */
export const isLatestBuild = (): boolean => readBuildInfo() !== null;

/** True when experimental features are off, given the saved setting and whether this is the latest build. */
export function experimentalOff(setting: boolean | null, latest: boolean = isLatestBuild()): boolean {
  return setting ?? !latest;
}

export function isExperimentalType(type: string | null | undefined): boolean {
  return !!type && (EXPERIMENTAL_TYPES as readonly string[]).includes(type);
}

/** For components: true while experimental features are off. */
export function useExperimentalOff(): boolean {
  return useSettings((s) => experimentalOff(s.disableExperimental));
}

/** For code outside components. */
export function experimentalOffNow(): boolean {
  return experimentalOff(useSettings.getState().disableExperimental);
}
