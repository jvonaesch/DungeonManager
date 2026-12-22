import { afterEach, describe, expect, it, vi } from 'vitest';
import { isIosInstallable } from './iosInstall';

const IPAD =
  'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

describe('isIosInstallable', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is true on an iPad that has not installed the app', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPAD);
    expect(isIosInstallable(false)).toBe(true);
    expect(isIosInstallable(true)).toBe(false);
  });

  it('is false on desktop browsers', () => {
    expect(isIosInstallable(false)).toBe(false);
  });
});
