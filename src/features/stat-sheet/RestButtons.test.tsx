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

  it('offers to spend hit dice on a short rest, and a long rest gives half of them back', () => {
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
    const spend = screen.getByRole('textbox', { name: /^Spend d8 hit dice/, hidden: true });
    fireEvent.change(spend, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Roll d8 hit die of Aria Windrunner', hidden: true }));
    expect(spend).toHaveValue('1');
    expect(screen.getByText('2 of 4 used', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Aria Windrunner hit points', hidden: true })).toHaveAttribute(
      'aria-valuenow',
      '12',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rest and roll 1 hit die', hidden: true }));
    const saved = onChange.mock.lastCall![0] as StatSheet;
    expect(saved.hitDiceUsed).toEqual({ '8': 3 });
    expect(saved.hitPoints.current).toBe(5 + 7 + 7); // d8 rolls 5, Con +2
    expect(screen.getByText(/Spent 2 hit dice \(d8: 5, d8: 5\), healed 14 HP/)).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole('button', { name: 'Roll d8 hit die: 1d8 + 2' }));
    expect(useRoller.getState().open).toBe(true);
  });

  it('has no rest buttons in a read-only campaign', () => {
    renderSheet('view', aria, false);
    expect(screen.queryByRole('button', { name: /Short rest/ })).toBeNull();
  });
});
