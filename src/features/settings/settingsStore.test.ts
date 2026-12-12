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
});
