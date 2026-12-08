import { describe, expect, it } from 'vitest';
import { isDesktopApp } from './desktop';

describe('isDesktopApp', () => {
  it('recognises the desktop app origin', () => {
    expect(isDesktopApp({ protocol: 'app:', host: 'dungeon-manager' })).toBe(true);
  });

  it('is false in a browser', () => {
    expect(isDesktopApp({ protocol: 'https:', host: 'example.github.io' })).toBe(false);
    expect(isDesktopApp({ protocol: 'http:', host: 'localhost:5173' })).toBe(false);
    expect(isDesktopApp({ protocol: 'app:', host: 'other' })).toBe(false);
    expect(isDesktopApp()).toBe(false);
  });
});
