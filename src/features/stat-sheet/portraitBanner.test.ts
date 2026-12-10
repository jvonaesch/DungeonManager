import { describe, expect, it } from 'vitest';
import { coveredHeight } from './portraitBanner';

describe('coveredHeight', () => {
  it('is 0 while the banner is fully visible', () => {
    expect(coveredHeight(100, 100, 390)).toBe(0);
    expect(coveredHeight(100, 140, 390)).toBe(0);
  });

  it('grows as the banner scrolls above the area', () => {
    expect(coveredHeight(100, -50, 390)).toBe(150);
  });

  it('stops at the full height', () => {
    expect(coveredHeight(100, -900, 390)).toBe(390);
  });
});
