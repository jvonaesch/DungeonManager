import { describe, expect, it } from 'vitest';
import { resolvePreferences } from './preferences';
import { defaultSettings } from './settingsStore';

const system = { prefersLight: true, prefersReducedMotion: true, prefersMoreContrast: false };

describe('resolvePreferences', () => {
  it('follows the operating system when set to system', () => {
    expect(resolvePreferences({ theme: 'system', motion: 'system', contrast: 'system' }, system)).toEqual({
      theme: 'light',
      motion: 'reduced',
      contrast: 'normal',
    });
  });

  it('lets explicit settings override the operating system', () => {
    expect(resolvePreferences({ theme: 'dark', motion: 'full', contrast: 'more' }, system)).toEqual({
      theme: 'dark',
      motion: 'full',
      contrast: 'more',
    });
  });

  it('has motion on by default, whatever the operating system says', () => {
    expect(defaultSettings.motion).toBe('full');
  });
});
