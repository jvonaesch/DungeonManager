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

  it('has no rest buttons in a read-only campaign', () => {
    renderSheet('view', aria, false);
    expect(screen.queryByRole('button', { name: /Short rest/ })).toBeNull();
  });
});
