import { describe, expect, it, vi } from 'vitest';
import { featureCardEntries } from './cardFileLinks';
import { featureSchema } from '../../types/statSheet';

describe('featureCardEntries', () => {
  it('keeps a valid feature (empty description) when linking to a feature card', () => {
    const apply = vi.fn();
    const [entry] = featureCardEntries(
      { name: 'Nimble Escape', description: 'Disengage as a bonus action.', source: 'Goblin' },
      { file: 'cards.json', card: 'c1' } as never,
      apply,
    );
    if (entry === 'separator' || !('onSelect' in entry)) throw new Error('no entry');
    entry.onSelect?.();
    const next = apply.mock.calls[0][0];
    expect(next.link?.file).toBe('cards.json');
    expect(featureSchema.safeParse(next).success).toBe(true);
  });
});
