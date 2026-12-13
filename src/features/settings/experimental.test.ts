import { afterEach, describe, expect, it } from 'vitest';
import { experimentalOff, experimentalOffNow, isExperimentalType } from './experimental';
import { defaultSettings, useSettings } from './settingsStore';

afterEach(() => {
  localStorage.clear();
  useSettings.setState({ ...defaultSettings });
});

describe('experimental features', () => {
  it('are off by default, except in the latest build', () => {
    expect(experimentalOff(null, false)).toBe(true);
    expect(experimentalOff(null, true)).toBe(false);
  });

  it('follow an explicit choice in every build', () => {
    expect(experimentalOff(false, false)).toBe(false);
    expect(experimentalOff(true, true)).toBe(true);
  });

  it('read the setting', () => {
    expect(experimentalOffNow()).toBe(true);
    useSettings.getState().update({ disableExperimental: false });
    expect(experimentalOffNow()).toBe(false);
  });

  it('know the experimental document types', () => {
    expect(isExperimentalType('spellList')).toBe(true);
    expect(isExperimentalType('tables')).toBe(false);
    expect(isExperimentalType(null)).toBe(false);
  });
});
