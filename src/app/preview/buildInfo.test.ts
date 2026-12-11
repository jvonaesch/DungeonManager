import { describe, expect, it } from 'vitest';
import { readBuildInfo } from './buildInfo';

describe('readBuildInfo', () => {
  it('returns null for normal builds', () => {
    expect(readBuildInfo({})).toBeNull();
    expect(readBuildInfo({ VITE_BUILD_BRANCH: 'main' })).toBeNull();
  });

  it('shortens the commit to 7 characters', () => {
    expect(readBuildInfo({ VITE_BUILD_BRANCH: 'dev/dice', VITE_BUILD_COMMIT: '0123456789abcdef' })).toEqual({
      branch: 'dev/dice',
      commit: '0123456',
    });
  });
});
