import { afterEach, describe, expect, it } from 'vitest';
import { experimentalEnabled, experimentalEnabledNow, isExperimentalType } from './experimental';
import { defaultSettings, useSettings } from './settingsStore';

afterEach(() => {
  localStorage.clear();
  useSettings.setState({ ...defaultSettings });
});

describe('experimental features', () => {
  it('are off by default, except in the latest build', () => {
    expect(experimentalEnabled(null, false)).toBe(false);
    expect(experimentalEnabled(null, true)).toBe(true);
  });

  it('follow an explicit choice in every build', () => {
    expect(experimentalEnabled(true, false)).toBe(true);
    expect(experimentalEnabled(false, true)).toBe(false);
  });

  it('read the setting', () => {
    expect(experimentalEnabledNow()).toBe(false);
    useSettings.getState().update({ enableExperimental: true });
    expect(experimentalEnabledNow()).toBe(true);
  });

  it('know the experimental document types', () => {
    // The spell list and the card index are core now.
    expect(isExperimentalType('spellList')).toBe(false);
    expect(isExperimentalType('cardIndex')).toBe(false);
    expect(isExperimentalType('tables')).toBe(false);
    expect(isExperimentalType(null)).toBe(false);
  });
});
