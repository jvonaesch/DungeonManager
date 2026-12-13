import { describe, expect, it } from 'vitest';
import { descriptionLayout } from './cardLayout';

describe('descriptionLayout', () => {
  it('shows one short line below the head', () => {
    expect(descriptionLayout('Advantage on saves against being frightened.')).toBe('below');
  });
  it('folds long, multi-line and empty descriptions', () => {
    expect(descriptionLayout('x'.repeat(200))).toBe('fold');
    expect(descriptionLayout('one\n\ntwo')).toBe('fold');
    expect(descriptionLayout('')).toBe('fold');
    expect(descriptionLayout(undefined)).toBe('fold');
  });
  it('folds a card with extra details even when the description is short', () => {
    expect(descriptionLayout('Short.', true)).toBe('fold');
  });
});
