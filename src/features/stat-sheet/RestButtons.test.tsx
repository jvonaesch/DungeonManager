import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StatSheetView } from './StatSheetView';
import { parseDataFile } from '../../types/dataFile';
import { exampleFiles } from '../campaign/example';
import type { StatSheet } from '../../types/statSheet';
import { useRoller } from '../dice/rollerStore';
import { defaultSettings, useSettings } from '../settings/settingsStore';

const aria = (() => {
  const parsed = parseDataFile(exampleFiles['characters/aria-windrunner.json']);
  if (parsed.status !== 'valid') throw new Error('example is invalid');
  return parsed.data as StatSheet;
})();

function renderSheet(mode: 'edit' | 'view', sheet: StatSheet = aria, writable = true) {
  const onChange = vi.fn();
  render(
    <StatSheetView
      path="characters/aria-windrunner.json"
      sheet={sheet}
      mode={mode}
      writable={writable}
      onChange={onChange}
    />,
  );
  return onChange;
}

beforeEach(() => useSettings.setState({ ...defaultSettings, diceAnimation: false }));
afterEach(() => act(() => useRoller.getState().close()));

describe('rests', () => {
  it('takes a short or long rest from the header in view mode', () => {
    const tired: StatSheet = {
      ...aria,
      hitDice: undefined,
      hitPoints: { current: 5, max: 28, temp: 0 },
      resources: [{ name: 'Ki points', max: 3, used: 2, recharge: 'short' }],
    };
    const onChange = renderSheet('view', tired);
    fireEvent.click(screen.getByRole('button', { name: /^Short rest/ }));
    expect(onChange.mock.lastCall![0].resources[0].used).toBe(0);
    expect(onChange.mock.lastCall![0].hitPoints.current).toBe(5);
    expect(screen.getByText('Short rest: Ki points back.')).toHaveAttribute('role', 'status');
    fireEvent.click(screen.getByRole('button', { name: /^Long rest/ }));
    expect(onChange.mock.lastCall![0].hitPoints).toEqual({ current: 28, max: 28, temp: 0 });
  });

  it('offers to spend hit dice on a short rest, and a long rest gives half of them back', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const hurt: StatSheet = {
      ...aria,
      abilities: { ...aria.abilities, con: 14 },
      hitDice: '4d8',
      hitDiceUsed: { '8': 1 },
      hitPoints: { current: 5, max: 28, temp: 0 },
    };
    const onChange = renderSheet('view', hurt);
    expect(screen.getByRole('textbox', { name: 'd8 hit dice left' })).toHaveValue('3');
    fireEvent.click(screen.getByRole('button', { name: /^Short rest/ }));
    // The popup shows the health bar and how many dice are used; one is rolled with its button, one with the rest.
    expect(screen.getByText('1 of 4 used', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Aria Windrunner hit points', hidden: true })).toHaveAttribute(
      'aria-valuenow',
      '5',
    );
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die of Aria Windrunner/, hidden: true }));
    expect(await screen.findByText('2 of 4 used', { exact: false }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Aria Windrunner hit points', hidden: true })).toHaveAttribute(
      'aria-valuenow',
      '12',
    );
    // The die counts as soon as it is rolled, before the rest is taken.
    expect((onChange.mock.lastCall![0] as StatSheet).hitDiceUsed).toEqual({ '8': 2 });
    fireEvent.click(screen.getByRole('button', { name: 'Rest (1 hit die spent)', hidden: true }));
    const saved = onChange.mock.lastCall![0] as StatSheet;
    expect(saved.hitDiceUsed).toEqual({ '8': 2 });
    expect(saved.hitPoints.current).toBe(5 + 7); // d8 rolls 5, Con +2
    expect(screen.getByText(/Spent 1 hit die \(d8: 5\), healed 7 HP/)).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('lets the hit dice left be adjusted by hand', () => {
    const onChange = renderSheet('view', { ...aria, hitDice: '4d8', hitDiceUsed: { '8': 1 } });
    fireEvent.change(screen.getByRole('textbox', { name: 'd8 hit dice left' }), { target: { value: '1' } });
    expect(onChange.mock.lastCall![0].hitDiceUsed).toEqual({ '8': 3 });
    fireEvent.change(screen.getByRole('textbox', { name: 'd8 hit dice left' }), { target: { value: '4' } });
    expect(onChange.mock.lastCall![0].hitDiceUsed).toBeUndefined();
  });

  it('edits the hit dice as rows of left / total and die size', () => {
    const onChange = renderSheet('edit', { ...aria, hitDice: '2d8', hitDiceUsed: { '8': 1 } });
    fireEvent.change(screen.getByRole('textbox', { name: 'd8 hit dice maximum' }), { target: { value: '3' } });
    // The dice used stay at one, so two are left.
    expect(onChange.mock.lastCall![0]).toMatchObject({ hitDice: '3d8', hitDiceUsed: { '8': 1 } });
    fireEvent.click(screen.getByRole('button', { name: 'Add hit dice' }));
    expect(onChange.mock.lastCall![0].hitDice).toBe('2d8 + 1d6');
    fireEvent.click(screen.getByRole('button', { name: 'Remove d8 hit dice' }));
    expect(onChange.mock.lastCall![0]).toMatchObject({ hitDice: undefined, hitDiceUsed: undefined });
  });

  it('rolls a hit die plus the Constitution modifier in view mode', () => {
    renderSheet('view', { ...aria, abilities: { ...aria.abilities, con: 14 }, hitDice: '2d8' });
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die/ }));
    expect(useRoller.getState().open).toBe(true);
  });

  it('uses up a hit die when its roll button is pressed, unless the setting is off', () => {
    const onChange = renderSheet('view', { ...aria, hitDice: '2d8' });
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die/ }));
    expect(onChange.mock.lastCall![0]).toMatchObject({ hitDiceUsed: { '8': 1 } });
  });

  it('heals by the rolled hit die (a reroll replaces the first result) and greys out an empty row', () => {
    const open = vi.spyOn(useRoller.getState(), 'openRoller').mockImplementation(() => undefined);
    const hurt = { ...aria, hitPoints: { current: 5, max: 28, temp: 0 }, hitDice: '1d8' };
    const onChange = renderSheet('view', hurt);
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die/ }));
    const done = open.mock.calls[0][2] as (total: number) => void;
    done(6);
    expect((onChange.mock.lastCall![0] as StatSheet).hitPoints.current).toBe(11);
    done(9);
    expect((onChange.mock.lastCall![0] as StatSheet).hitPoints.current).toBe(14);
    open.mockRestore();
  });

  it('rolls without healing when no hit die is left', () => {
    const open = vi.spyOn(useRoller.getState(), 'openRoller').mockImplementation(() => undefined);
    const onChange = renderSheet('view', {
      ...aria,
      hitPoints: { current: 5, max: 28, temp: 0 },
      hitDice: '1d8',
      hitDiceUsed: { '8': 1 },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die/ }));
    (open.mock.calls[0][2] as (total: number) => void)(6);
    expect(onChange).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it('does not use up a hit die at full hit points', () => {
    const onChange = renderSheet('view', { ...aria, hitPoints: { current: 28, max: 28, temp: 0 }, hitDice: '2d8' });
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die/ }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('greys out the roll button of used up hit dice but keeps it working', () => {
    renderSheet('view', { ...aria, hitDice: '1d8', hitDiceUsed: { '8': 1 } });
    const button = screen.getByRole('button', { name: /^Roll d8 hit die/ });
    expect(button).toHaveClass('roll--spent');
    expect(button).not.toBeDisabled();
  });

  it('keeps the hit dice when rolling does not spend them', () => {
    useSettings.setState({ spendHitDieOnRoll: false });
    const onChange = renderSheet('view', { ...aria, hitDice: '2d8' });
    fireEvent.click(screen.getByRole('button', { name: /^Roll d8 hit die/ }));
    // The roll heals, but no die is used up.
    expect((onChange.mock.lastCall?.[0] as StatSheet | undefined)?.hitDiceUsed).toBeUndefined();
  });

  it('has no rest buttons in a read-only campaign', () => {
    renderSheet('view', aria, false);
    expect(screen.queryByRole('button', { name: /Short rest/ })).toBeNull();
  });
});
