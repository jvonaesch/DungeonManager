import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captionParts, HISTORY_STORAGE_KEY, SHUFFLE_MS, useRoller } from './rollerStore';
import { dice } from './dice';
import { defaultSettings, useSettings } from '../settings/settingsStore';

beforeEach(() => {
  vi.useFakeTimers();
  // The history is off by default; most tests here look at it.
  useSettings.setState({ ...defaultSettings, rollHistory: true });
  useRoller.setState({ history: [], dice: dice(1, 20), active: 0 });
});

afterEach(() => {
  useRoller.getState().close();
  vi.useRealTimers();
});

describe('dice roller shuffle', () => {
  it('shuffles for about half a second after opening, then stops on the result', () => {
    useRoller.getState().openRoller(dice(2, 6, 1));
    const { result } = useRoller.getState();
    expect(useRoller.getState().shuffling).toBe(true);

    vi.advanceTimersByTime(SHUFFLE_MS - 1);
    expect(useRoller.getState().shuffling).toBe(true);

    vi.advanceTimersByTime(1);
    expect(useRoller.getState().shuffling).toBe(false);
    // The result was decided up front and does not change during the shuffle.
    expect(useRoller.getState().result).toBe(result);
    expect(result!.groups[0].rolls).toHaveLength(2);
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

  it('keeps rolling until stopped when that setting is on', () => {
    useSettings.setState({ keepRolling: true });
    useRoller.getState().openRoller();
    vi.advanceTimersByTime(SHUFFLE_MS * 20);
    expect(useRoller.getState().shuffling).toBe(true);
    expect(useRoller.getState().history).toHaveLength(0);
    useRoller.getState().stop();
    expect(useRoller.getState().shuffling).toBe(false);
    expect(useRoller.getState().history).toHaveLength(1);
  });

  it('never keeps rolling when motion is reduced', () => {
    useSettings.setState({ keepRolling: true, motion: 'reduced' });
    useRoller.getState().openRoller();
    expect(useRoller.getState().shuffling).toBe(false);
  });
});

describe('changing the dice', () => {
  beforeEach(() => useSettings.setState({ diceAnimation: false }));

  it('updates only the total when the modifier changes', () => {
    useRoller.getState().openRoller(dice(1, 20));
    const before = useRoller.getState().result!;
    useRoller.getState().setModifier(3);
    const after = useRoller.getState().result!;
    expect(after.groups).toEqual(before.groups);
    expect(after.total).toBe(before.total + 3);
    expect(useRoller.getState().history[0].total).toBe(after.total);
  });

  it('rolls again when the die type changes', () => {
    useRoller.getState().openRoller(dice(1, 20));
    const rollId = useRoller.getState().rollId;
    useRoller.getState().setGroup(0, { sides: 6 });
    expect(useRoller.getState().rollId).toBe(rollId + 1);
    expect(useRoller.getState().result!.dice.groups[0].sides).toBe(6);
  });

  it('keeps the dice count between 1 and 20', () => {
    useRoller.getState().openRoller(dice(1, 6));
    useRoller.getState().setGroup(0, { count: 0 });
    expect(useRoller.getState().dice.groups[0].count).toBe(1);
    useRoller.getState().setGroup(0, { count: 50 });
    expect(useRoller.getState().dice.groups[0].count).toBe(20);
  });

  it('adds and removes dice groups for mixed rolls', () => {
    useRoller.getState().openRoller(dice(1, 8));
    useRoller.getState().addGroup();
    expect(useRoller.getState().dice.groups).toHaveLength(2);
    expect(useRoller.getState().active).toBe(1);
    expect(useRoller.getState().result!.groups).toHaveLength(2);
    useRoller.getState().removeGroup(0);
    expect(useRoller.getState().dice.groups).toEqual([{ count: 1, sides: 20 }]);
    expect(useRoller.getState().active).toBe(0);
  });

  it('adds the die a game system asks for', () => {
    useRoller.getState().openRoller(dice(1, 8));
    useRoller.getState().addGroup({ count: 2, sides: 10 });
    expect(useRoller.getState().dice.groups[1]).toEqual({ count: 2, sides: 10 });
  });

  it('keeps the keep count below the dice count', () => {
    useRoller.getState().openRoller(dice(4, 6));
    useRoller.getState().setGroup(0, { keep: { mode: 'highest', count: 9 } });
    expect(useRoller.getState().dice.groups[0].keep).toEqual({ mode: 'highest', count: 3 });
    useRoller.getState().setGroup(0, { count: 1 });
    expect(useRoller.getState().dice.groups[0].keep).toBeUndefined();
  });

  it('rolls typed notation and reports mistakes', () => {
    useRoller.getState().openRoller();
    expect(useRoller.getState().rollNotation('1d8 + 2d6 + 1')).toBeNull();
    expect(useRoller.getState().dice.groups).toHaveLength(2);
    expect(useRoller.getState().rollNotation('2d1')).toContain('d1');
  });
});

describe('roll history', () => {
  beforeEach(() => useSettings.setState({ diceAnimation: false }));

  it('records each revealed roll, newest first, with its caption', () => {
    useRoller.getState().openRoller(dice(1, 20, 2), 'Aria · Stealth');
    useRoller.getState().reroll();
    const { history, result } = useRoller.getState();
    expect(history).toHaveLength(2);
    expect(history[0].total).toBe(result!.total);
    expect(history[0].label).toBe('Aria · Stealth');
    expect(history[0].notation).toBe('1d20 + 2');
  });

  it('is off by default', () => {
    expect(defaultSettings.rollHistory).toBe(false);
  });

  it('is not recorded when turned off', () => {
    useSettings.setState({ rollHistory: false });
    useRoller.getState().openRoller();
    expect(useRoller.getState().history).toHaveLength(0);
  });
});

describe('common rolls', () => {
  beforeEach(() => useSettings.setState({ diceAnimation: false }));

  it('rolls the notation as a roll of its own, captioned with its name', () => {
    const onResult = vi.fn();
    useRoller.getState().openRoller(dice(1, 20, 5), 'Aria · Stealth', onResult);
    onResult.mockClear();
    expect(useRoller.getState().rollCommon('2d20kh1', 'Advantage')).toBeNull();
    expect(useRoller.getState().dice).toEqual({
      groups: [{ count: 2, sides: 20, keep: { mode: 'highest', count: 1 } }],
      modifier: 0,
    });
    expect(useRoller.getState()).toMatchObject({ title: 'Advantage', label: undefined });
    useRoller.getState().rollCommon('1d8 + 3', 'Longsword');
    expect(useRoller.getState().dice).toEqual(dice(1, 8, 3));
    expect(onResult).not.toHaveBeenCalled();
    expect(useRoller.getState().rollCommon('nonsense', 'Bad')).not.toBeNull();
  });

  it('keeps the caption of the roll before when the common roll keeps the name', () => {
    useSettings.setState({ rollHistory: true });
    useRoller.getState().openRoller(dice(1, 20, 5), 'Aria · Stealth');
    useRoller.getState().rollCommon('2d20kh1 + x', 'Advantage', true);
    expect(useRoller.getState()).toMatchObject({ label: 'Aria · Stealth', extra: 'Advantage', title: undefined });
    expect(useRoller.getState().history[0].label).toBe('Aria · Stealth · Advantage');
    // Another one replaces the added name instead of piling up.
    useRoller.getState().rollCommon('2d20kl1 + x', 'Disadvantage', true);
    expect(useRoller.getState().history[0].label).toBe('Aria · Stealth · Disadvantage');
    // One that doesn't keep the name becomes the title.
    useRoller.getState().rollCommon('8d6', 'Fireball');
    expect(useRoller.getState()).toMatchObject({ label: undefined, extra: undefined, title: 'Fireball' });
    expect(useRoller.getState().history[0].label).toBe('Fireball');
  });

  it('keeps sending the result where the roll sent it while the common roll keeps the name', () => {
    const spy = vi.fn();
    const entered = Object.assign((total: number) => spy(total), { target: 'Entered as initiative' });
    useRoller.getState().openRoller(dice(1, 20, 3), 'Aria · Initiative', entered);
    useRoller.getState().rollCommon('2d20kh1 + x', 'Advantage', true);
    expect(useRoller.getState().resultTarget).toBe('Entered as initiative');
    expect(spy).toHaveBeenCalledTimes(2);
    // One that replaces the roll is not that roll any more.
    useRoller.getState().rollCommon('8d6', 'Fireball');
    expect(useRoller.getState().resultTarget).toBeUndefined();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('leaves repeated caption parts out', () => {
    expect(captionParts(['Advantage', null, 'Aria · Stealth', 'advantage', '', 'Stealth'])).toEqual([
      'Advantage',
      'Aria',
      'Stealth',
    ]);
  });

  it('keeps the modifier of the previous roll with x', () => {
    useRoller.getState().openRoller(dice(1, 20, 5), 'Aria · Stealth');
    expect(useRoller.getState().rollCommon('2d20kh1 + x', 'Advantage')).toBeNull();
    expect(useRoller.getState().dice).toEqual({
      groups: [{ count: 2, sides: 20, keep: { mode: 'highest', count: 1 } }],
      modifier: 5,
    });
    // x refers to the roll just made, so rolling it again keeps the same bonus.
    useRoller.getState().rollNotation('2d20kl1 + x');
    expect(useRoller.getState().dice.modifier).toBe(5);
    useRoller.getState().rollNotation('1d20 + x + 1');
    expect(useRoller.getState().dice.modifier).toBe(6);
  });
});

describe('history across reloads', () => {
  beforeEach(() => useSettings.setState({ diceAnimation: false }));

  it('is saved in localStorage and restored', async () => {
    useRoller.getState().openRoller(dice(1, 20, 2), 'Aria · Stealth');
    const stored = localStorage.getItem(HISTORY_STORAGE_KEY)!;
    const saved = JSON.parse(stored);
    expect(saved.state.history[0].label).toBe('Aria · Stealth');
    expect(saved.state.result).toBeUndefined();

    // Simulate a reload: forget the state in memory, then read it back from storage.
    const { rollId } = useRoller.getState();
    useRoller.setState({ history: [], rollId: 0 });
    localStorage.setItem(HISTORY_STORAGE_KEY, stored);
    await useRoller.persist.rehydrate();
    expect(useRoller.getState().history[0].label).toBe('Aria · Stealth');
    expect(useRoller.getState().rollId).toBe(rollId);
  });

  it('marks natural 20s', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    useRoller.getState().openRoller(dice(1, 20));
    expect(useRoller.getState().history[0].natural20).toBe(true);
    vi.restoreAllMocks();
  });
});
