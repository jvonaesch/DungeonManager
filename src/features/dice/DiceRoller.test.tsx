import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { useUi } from '../../app/uiStore';
import { defaultSettings, useSettings } from '../settings/settingsStore';
import { SHUFFLE_MS, useRoller } from './rollerStore';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useSettings.setState(defaultSettings);
  useUi.setState({ sidebarOpen: true, settingsOpen: false });
});

afterEach(() => {
  act(() => useRoller.getState().close());
  vi.useRealTimers();
});

describe('dice roller popup', () => {
  it('opens from the toolbar, shuffles, then shows the total', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    expect(useRoller.getState().open).toBe(true);
    // While shuffling, the number on screen is hidden from screen readers.
    expect(
      screen.getByRole('status', { name: 'Total', hidden: true }).querySelector('[aria-hidden="true"]'),
    ).not.toBeNull();

    act(() => vi.advanceTimersByTime(SHUFFLE_MS));
    const total = useRoller.getState().result!.total;
    expect(screen.getByRole('status', { name: 'Total', hidden: true })).toHaveTextContent(String(total));
  });

  it('shows the result at once when motion is reduced', () => {
    useSettings.setState({ motion: 'reduced' });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    const total = useRoller.getState().result!.total;
    expect(screen.getByRole('status', { name: 'Total', hidden: true })).toHaveTextContent(String(total));
  });

  it('switches the die type', () => {
    useSettings.setState({ diceAnimation: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('radio', { name: 'd6', hidden: true }));
    expect(screen.getByRole('heading', { name: '1d6', hidden: true })).toBeInTheDocument();
  });
});
