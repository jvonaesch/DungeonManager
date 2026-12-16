import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoller } from '../dice/rollerStore';
import { rollDamageAt } from './damageDrag';

const hp = { current: 10, max: 12, temp: 0 };

describe('rollDamageAt', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('opens the roller and applies the total to the hit points of the drop, also on a reroll', () => {
    const open = vi.spyOn(useRoller.getState(), 'openRoller').mockImplementation(() => undefined);
    const apply = vi.fn();
    expect(rollDamageAt({ notation: '1d8+3', label: 'Aria · Sword damage' }, 'Goblin', hp, apply)).toBe(true);
    const callback = open.mock.calls[0][2] as ((total: number) => void) & { target?: string };
    expect(open.mock.calls[0][1]).toBe('Aria · Sword damage → Goblin');
    expect(callback.target).toBe('Damage to Goblin');
    callback(4);
    callback(7);
    expect(apply).toHaveBeenNthCalledWith(1, { current: 6, max: 12, temp: 0 }, 4, false);
    expect(apply).toHaveBeenNthCalledWith(2, { current: 3, max: 12, temp: 0 }, 7, false);
  });

  it('heals for a healing action', () => {
    const open = vi.spyOn(useRoller.getState(), 'openRoller').mockImplementation(() => undefined);
    const apply = vi.fn();
    rollDamageAt({ notation: '1d8+2', label: 'Cure Wounds', healing: true }, 'Goblin', hp, apply);
    const callback = open.mock.calls[0][2] as ((total: number) => void) & { target?: string };
    expect(callback.target).toBe('Healing to Goblin');
    callback(5);
    expect(apply).toHaveBeenCalledWith({ current: 12, max: 12, temp: 0 }, 5, true);
  });

  it('does nothing for notation that cannot be read', () => {
    const open = vi.spyOn(useRoller.getState(), 'openRoller').mockImplementation(() => undefined);
    expect(rollDamageAt({ notation: 'lots', label: 'x' }, 'Goblin', hp, vi.fn())).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
});
