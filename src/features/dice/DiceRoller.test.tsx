import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { useUi } from '../../app/uiStore';
import { defaultSettings, useSettings } from '../settings/settingsStore';
import { SHUFFLE_MS, useRoller } from './rollerStore';
import { dice } from './dice';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useSettings.setState(defaultSettings);
  useUi.setState({ sidebarOpen: true, settingsOpen: false });
  useRoller.setState({ dice: dice(1, 20), active: 0, history: [] });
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

  it('keeps rolling until Stop is pressed when that setting is on', () => {
    useSettings.setState({ keepRolling: true });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    act(() => vi.advanceTimersByTime(SHUFFLE_MS * 10));
    expect(useRoller.getState().shuffling).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Stop', hidden: true }));
    expect(useRoller.getState().shuffling).toBe(false);
    expect(screen.getByRole('button', { name: 'Roll again', hidden: true })).toBeInTheDocument();
  });

  it('rolls typed notation with mixed dice', () => {
    useSettings.setState({ diceAnimation: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    const input = screen.getByRole('textbox', { name: 'Roll', hidden: true });
    fireEvent.change(input, { target: { value: '1d8 + 2d6 + 1' } });
    fireEvent.submit(input);
    expect(screen.getByRole('heading', { name: '1d8 + 2d6 + 1', hidden: true })).toBeInTheDocument();
    expect(screen.getAllByText(/^d(8|6): \d+$/)).toHaveLength(3);
  });

  it('sums only the highest dice with the advanced option', () => {
    useSettings.setState({ diceAnimation: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Advanced', hidden: true }));
    fireEvent.click(screen.getByRole('radio', { name: 'Highest', hidden: true }));
    expect(screen.getByRole('heading', { name: '2d20kh1', hidden: true })).toBeInTheDocument();
    expect(document.querySelector('.dice-roller__label')).toHaveTextContent('Advantage');
    expect(screen.getAllByText(/\(dropped\)/)).toHaveLength(1);
  });
});
