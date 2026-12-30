import { describe, expect, it } from 'vitest';
import { parseDuration } from './motionDuration';

describe('parseDuration', () => {
  it('reads milliseconds and seconds (the minified build writes .14s)', () => {
    expect(parseDuration('140ms')).toBe(140);
    expect(parseDuration(' .14s')).toBeCloseTo(140);
    expect(parseDuration('0s')).toBe(0);
    expect(parseDuration('0ms')).toBe(0);
    expect(parseDuration('')).toBe(0);
  });
});
