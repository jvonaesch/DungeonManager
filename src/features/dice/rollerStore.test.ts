import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHUFFLE_MS, useRoller } from './rollerStore';
import { defaultSettings, useSettings } from '../settings/settingsStore';

beforeEach(() => {
  vi.useFakeTimers();
  useSettings.setState(defaultSettings);
});

afterEach(() => {
  useRoller.getState().close();
  vi.useRealTimers();
});

describe('dice roller shuffle', () => {
  it('shuffles for about half a second after opening, then stops on the result', () => {
    useRoller.getState().openRoller({ count: 2, sides: 6, modifier: 1 });
    const { result } = useRoller.getState();
    expect(useRoller.getState().shuffling).toBe(true);

    vi.advanceTimersByTime(SHUFFLE_MS - 1);
    expect(useRoller.getState().shuffling).toBe(true);

    vi.advanceTimersByTime(1);
    expect(useRoller.getState().shuffling).toBe(false);
    // The result was decided up front and does not change during the shuffle.
    expect(useRoller.getState().result).toBe(result);
    expect(result!.rolls).toHaveLength(2);
  });

  it('does not shuffle when motion is reduced', () => {
    useSettings.setState({ motion: 'reduced' });
    useRoller.getState().openRoller();
    expect(useRoller.getState().shuffling).toBe(false);
  });

  it('does not shuffle when dice animation is turned off', () => {
    useSettings.setState({ diceAnimation: false });
    useRoller.getState().openRoller();
    expect(useRoller.getState().shuffling).toBe(false);
  });

  it('can be stopped early', () => {
    useRoller.getState().openRoller();
    useRoller.getState().stop();
    expect(useRoller.getState().shuffling).toBe(false);
  });
});

describe('changing the dice', () => {
  beforeEach(() => useSettings.setState({ diceAnimation: false }));

  it('updates only the total when the modifier changes', () => {
    useRoller.getState().openRoller({ count: 1, sides: 20, modifier: 0 });
    const before = useRoller.getState().result!;
    useRoller.getState().setDice({ modifier: 3 });
    const after = useRoller.getState().result!;
    expect(after.rolls).toEqual(before.rolls);
    expect(after.total).toBe(before.total + 3);
  });

  it('rolls again when the die type changes', () => {
    useRoller.getState().openRoller({ count: 1, sides: 20, modifier: 0 });
    const rollId = useRoller.getState().rollId;
    useRoller.getState().setDice({ sides: 6 });
    expect(useRoller.getState().rollId).toBe(rollId + 1);
    expect(useRoller.getState().result!.sides).toBe(6);
  });

  it('keeps the dice count between 1 and 20', () => {
    useRoller.getState().openRoller({ count: 1, sides: 6, modifier: 0 });
    useRoller.getState().setDice({ count: 0 });
    expect(useRoller.getState().dice.count).toBe(1);
    useRoller.getState().setDice({ count: 50 });
    expect(useRoller.getState().dice.count).toBe(20);
  });
});
