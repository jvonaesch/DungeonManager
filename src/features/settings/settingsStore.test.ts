import { afterEach, describe, expect, it } from 'vitest';
import { defaultSettings, useSettings } from './settingsStore';

afterEach(() => {
  localStorage.clear();
  useSettings.setState({ ...defaultSettings });
});

describe('settings migration', () => {
  it.each([
    ['bottom', true],
    ['column', true],
    ['hidden', false],
  ])('turns the old notes placement %s into showNotes %s', async (sheetNotes, showNotes) => {
    localStorage.setItem('dm-settings', JSON.stringify({ state: { sheetNotes }, version: 2 }));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().showNotes).toBe(showNotes);
    expect('sheetNotes' in useSettings.getState()).toBe(false);
  });

  it.each([
    [true, false],
    [false, true],
  ])('flips the old disableExperimental %s into enableExperimental %s', async (disable, enable) => {
    localStorage.setItem('dm-settings', JSON.stringify({ state: { disableExperimental: disable }, version: 3 }));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().enableExperimental).toBe(enable);
    expect('disableExperimental' in useSettings.getState()).toBe(false);
  });

  it('keeps following the build when the old setting was never chosen', async () => {
    localStorage.setItem('dm-settings', JSON.stringify({ state: { disableExperimental: null }, version: 3 }));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().enableExperimental).toBeNull();
  });

  it('turns the old default of the library tab setting on', async () => {
    localStorage.setItem('dm-settings', JSON.stringify({ state: { libraryAsTab: false }, version: 4 }));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().libraryAsTab).toBe(true);
  });

  it('keeps a choice made after the new default', async () => {
    localStorage.setItem('dm-settings', JSON.stringify({ state: { libraryAsTab: false }, version: 5 }));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().libraryAsTab).toBe(false);
  });
});
