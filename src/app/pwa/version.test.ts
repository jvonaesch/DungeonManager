import { describe, expect, it } from 'vitest';
import { compareVersions } from './version';

describe('compareVersions', () => {
  it('orders versions like semver', () => {
    expect(compareVersions('0.2.4', '0.2.3')).toBeGreaterThan(0);
    expect(compareVersions('v0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(compareVersions('0.2.3-alpha', '0.2.3')).toBeLessThan(0);
    expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.10')).toBeLessThan(0);
    expect(compareVersions('v1.2.3', '1.2.3')).toBe(0);
    expect(compareVersions('nightly', '0.0.1')).toBeLessThan(0);
    // Builds that are not releases are called `unstable` and are older than every release.
    expect(compareVersions('unstable', '0.0.1-alpha')).toBeLessThan(0);
    expect(compareVersions('v0.5.1-beta', 'unstable')).toBeGreaterThan(0);
  });
});
