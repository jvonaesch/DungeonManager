import { describe, expect, it } from 'vitest';
import { browserName, fallbackHint, folderLimitReason, folderSupport, type BrowserEnv } from './browserSupport';

const UA = {
  chrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0',
  safari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/142.0 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
};

const env = (patch: Partial<BrowserEnv>): BrowserEnv => ({
  userAgent: UA.chrome,
  secure: true,
  folderPicker: false,
  brave: false,
  browserStorage: true,
  ...patch,
});

describe('browser support', () => {
  it('edits folders in place where the folder picker exists', () => {
    expect(folderSupport(env({ folderPicker: true }))).toBe('folder');
    expect(folderLimitReason(env({ folderPicker: true }))).toBeNull();
  });

  it('falls back to a browser copy, or a read-only snapshot without writable private storage', () => {
    expect(folderSupport(env({}))).toBe('browser-copy');
    expect(folderSupport(env({ browserStorage: false }))).toBe('snapshot');
    expect(fallbackHint(env({}))).toMatch(/Export as \.zip/);
    expect(fallbackHint(env({ browserStorage: false }))).toMatch(/read-only/);
  });

  it('names browsers from the user agent', () => {
    expect(browserName(env({ userAgent: UA.edge }))).toBe('Edge');
    expect(browserName(env({ userAgent: UA.firefox }))).toBe('Firefox');
    expect(browserName(env({ userAgent: UA.safari }))).toBe('Safari');
    expect(browserName(env({ brave: true }))).toBe('Brave');
  });

  it('explains the limitation precisely', () => {
    expect(folderLimitReason(env({ secure: false }))).toMatch(/plain http/);
    expect(folderLimitReason(env({ userAgent: UA.firefox }))).toMatch(/^Firefox/);
    expect(folderLimitReason(env({ userAgent: UA.safari }))).toMatch(/^Safari/);
    expect(folderLimitReason(env({ userAgent: UA.iphoneChrome }))).toMatch(/iPhone and iPad/);
    expect(folderLimitReason(env({ brave: true }))).toMatch(/brave:\/\/flags/);
    expect(folderLimitReason(env({ userAgent: UA.android }))).toMatch(/Android/);
  });
});

describe('Android app', () => {
  it('edits folders in place through the native folder picker', () => {
    const app = env({ userAgent: UA.android, native: true });
    expect(folderSupport(app)).toBe('folder');
    expect(folderLimitReason(app)).toBeNull();
  });
});
